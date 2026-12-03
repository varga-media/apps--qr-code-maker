"""Verify SVG output with an independent XML parser and offline rasterizer."""

import json
import shutil
import subprocess
from pathlib import Path
from xml.etree import ElementTree

import pytest

PROJECT_ROOT = Path(__file__).resolve().parents[1]
SVG_NS = {"svg": "http://www.w3.org/2000/svg"}
PAYLOAD = "Wörthersee · 日本 · 👩🏽‍💻 · e\u0301"

RENDER_SVG = """
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('script.js', 'utf8');
const sandbox = vm.createContext({ TextEncoder, document: { getElementById() {} } });
vm.runInContext(fs.readFileSync('vendor/qrcode.min.js', 'utf8'), sandbox);
vm.runInContext(source.slice(0, source.indexOf('// --- Event Listeners ---')), sandbox);
const { payload, options } = JSON.parse(fs.readFileSync(0, 'utf8'));
process.stdout.write(sandbox.buildSvg(sandbox.createQRMatrix(payload, 'H'), options));
"""


def build_svg(**overrides):
    options = {
        "outputSize": 512,
        "quietZone": 4,
        "moduleScale": 1,
        "qrStyle": "square",
        "finderStyle": "square",
        "fgColor": "#000000",
        "bgColor": "#ffffff",
        "transparentBackground": False,
        "useGradient": False,
        "gradientColor": "#283759",
        "logoEnabled": False,
        "logoSize": 0.25,
        "useBadge": False,
    }
    return subprocess.run(
        ["node", "-e", RENDER_SVG],
        cwd=PROJECT_ROOT,
        input=json.dumps({"payload": PAYLOAD, "options": options | overrides}),
        text=True,
        encoding="utf-8",
        capture_output=True,
        check=True,
        timeout=10,
    ).stdout


@pytest.mark.parametrize(
    ("aspect", "width", "height"),
    [(4, 32, 128), (0.25, 128, 32)],
)
def test_rectangular_logo_clears_only_its_centered_footprint(aspect, width, height):
    svg = ElementTree.fromstring(build_svg(
        logoEnabled=True, logoSrc="data:image/png;base64,AAAA", logoAspect=aspect,
        useBadge=True, badgeText="QR",
    ))
    image = svg.find("svg:image", SVG_NS)
    assert image is not None
    assert float(image.attrib["width"]) == width
    assert float(image.attrib["height"]) == height
    assert float(image.attrib["x"]) == (512 - width) / 2
    assert float(image.attrib["y"]) == (512 - height) / 2
    mat = svg[-2]
    assert float(mat.attrib["width"]) == pytest.approx(width + 2 * 512 * 0.018, abs=0.001)
    assert float(mat.attrib["height"]) == pytest.approx(height + 2 * 512 * 0.018, abs=0.001)
    assert svg.find("svg:text", SVG_NS) is None

    plain = ElementTree.fromstring(build_svg())
    square_logo = ElementTree.fromstring(build_svg(
        logoEnabled=True, logoSrc="data:image/png;base64,AAAA", logoAspect=1,
    ))
    assert len(plain) > len(svg) > len(square_logo)


@pytest.mark.parametrize(("kind", "tag"), [("linear", "linearGradient"), ("radial", "radialGradient")])
def test_gradient_coordinates_span_the_whole_symbol(kind, tag):
    svg = ElementTree.fromstring(build_svg(useGradient=True, gradientType=kind))
    gradient = svg.find(f"svg:defs/svg:{tag}", SVG_NS)
    assert gradient is not None
    assert gradient.attrib["gradientUnits"] == "userSpaceOnUse"
    if kind == "linear":
        assert gradient.attrib["x1"] == gradient.attrib["y1"] == "0"
        assert gradient.attrib["x2"] == gradient.attrib["y2"] == "512"
    else:
        assert gradient.attrib["cx"] == gradient.attrib["cy"] == "256"
        assert float(gradient.attrib["r"]) == pytest.approx(512 * 0.65)
        assert gradient[0].attrib["offset"] == "15.385%"
    assert len(svg.findall("svg:rect[@fill='url(#qrGradient)']", SVG_NS)) > 100


def test_badge_escapes_markup_and_replaces_only_invalid_xml_characters():
    svg = ElementTree.fromstring(build_svg(useBadge=True, badgeText='<&"🙂\x01\uffff\ud800'))
    assert svg.find("svg:text", SVG_NS).text == '<&"🙂\ufffd\ufffd\ufffd'
    assert svg.find(".//svg:script", SVG_NS) is None


def test_svg_rasterizes_and_scans_offline(tmp_path):
    for program in ("rsvg-convert", "zbarimg"):
        if shutil.which(program) is None:
            pytest.skip(f"{program} is unavailable")
    vector = tmp_path / "symbol.svg"
    raster = tmp_path / "symbol.png"
    vector.write_text(build_svg(useGradient=True, gradientType="linear"), encoding="utf-8")
    subprocess.run(["rsvg-convert", "-o", raster, vector], check=True, timeout=10)
    result = subprocess.run(
        ["zbarimg", "--nodbus", "--raw", "--quiet", raster],
        check=True, capture_output=True, encoding="utf-8", timeout=10,
    )
    assert result.stdout == PAYLOAD + "\n"

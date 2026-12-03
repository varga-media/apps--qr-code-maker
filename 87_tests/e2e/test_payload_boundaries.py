"""Browser checks for QR payload limits and local file handling."""

import xml.etree.ElementTree as ET

from playwright.sync_api import expect


def test_utf8_limit_updates_with_ecc_and_invalidates_export(qr_page):
    q = qr_page
    q.locator("select#eccLevel").evaluate(
        """select => {
            select.value = 'H';
            select.dispatchEvent(new Event('change', {bubbles: true}));
        }"""
    )
    expect(q.locator("#byteLimit")).to_have_text("1273")
    field = q.locator("#qrText")
    boundary = "🙂" * 318 + "x"
    field.fill(boundary)
    expect(q.locator("#charCount")).to_have_text("1273")
    expect(q.locator("#downloadBtn")).to_be_enabled()
    field.fill(boundary + "x")
    expect(q.locator("#charCount")).to_have_text("1274")
    expect(q.locator("#statusText")).to_have_text("Zu viele Daten")
    expect(q.locator("#downloadBtn")).to_be_disabled()
    expect(q.locator("#shareBtn")).to_be_disabled()


def test_link_scheme_rejection_and_literal_text_svg(qr_page, select_type):
    q = qr_page
    text = "javascript:synthetic-marker"
    q.locator("#qrText").fill(text)
    expect(q.locator("#statusText")).to_have_text("Ungeeigneter Link")
    expect(q.locator("#downloadBtn")).to_be_disabled()

    select_type("text")
    q.locator("#plainText").fill(text)
    q.locator("#brandingDetails summary").click()
    if not q.locator("#useBadge").is_checked():
        q.locator("#useBadge").check()
    q.locator("#badgeText").fill("<&🙂")
    q.locator('[data-format="svg"]').click()
    with q.expect_download() as downloaded:
        q.locator("#downloadBtn").click()
    root = ET.parse(downloaded.value.path()).getroot()
    assert root.findall(".//{*}a") == []
    assert all(not name.endswith("href") for node in root.iter() for name in node.attrib)
    assert list(root.itertext()) == ["<&🙂"]
    assert text not in ET.tostring(root, encoding="unicode")


def test_mislabeled_logo_remains_visible_after_the_qr_redraw(qr_page):
    q = qr_page
    q.locator("#qrText").fill("https://example.test/fixture")
    q.locator("#brandingDetails summary").click()
    q.locator("#logoEnabled").check()
    q.locator("#logoInput").set_input_files({
        "name": "fixture.png",
        "mimeType": "image/png",
        "buffer": b'<svg xmlns="http://www.w3.org/2000/svg"/>',
    })
    expect(q.locator("#downloadBtn")).to_be_enabled()
    expect(q.locator("#errorMessage")).to_be_visible()
    expect(q.locator("#errorMessage")).to_contain_text("Bildkopf")
    expect(q.locator("#logoName")).to_have_text("Kein Logo ausgewaehlt")

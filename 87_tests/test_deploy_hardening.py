"""Security and robustness hardening tests for deploy.sh."""

import os
import shutil
import subprocess
from pathlib import Path

import pytest

DEPLOY = Path(__file__).resolve().parents[1] / "deploy.sh"


def _make_docker_stub(tmp_path: Path, ps_output: str = "qr-code-maker Up") -> tuple[Path, Path]:
    trace = tmp_path / "docker.log"
    trace.write_text("", encoding="utf-8")
    bash_env = tmp_path / "docker-stub.sh"
    bash_env.write_text(
        f"""docker() {{
    printf '%s|%s\\n' "$PWD" "$*" >> "$DOCKER_TRACE"
    case "$1 $2" in
        'compose ps')
            printf '%s\\n' "$FAKE_PS_OUTPUT"
            ;;
    esac
}}
sleep() {{ :; }}
""",
        encoding="utf-8",
    )
    return bash_env, trace


def _run_deploy_script(
    script_arg: str,
    cwd: Path,
    bash_env: Path,
    trace: Path,
    *,
    ps_output: str = "qr-code-maker Up",
    extra_env: dict[str, str] | None = None,
) -> tuple[subprocess.CompletedProcess[str], list[str]]:
    trace.write_text("", encoding="utf-8")
    env = {
        "PATH": os.defpath,
        "HOME": str(cwd),
        "BASH_ENV": str(bash_env),
        "DOCKER_TRACE": str(trace),
        "FAKE_PS_OUTPUT": ps_output,
    }
    if extra_env:
        env.update(extra_env)
    result = subprocess.run(
        ["bash", "--", script_arg, "prod"],
        cwd=cwd,
        env=env,
        capture_output=True,
        encoding="utf-8",
        timeout=10,
    )
    return result, trace.read_text(encoding="utf-8").splitlines()


def test_deploy_ignores_cdpath_hijack_on_relative_invocation(tmp_path):
    real_app = tmp_path / "app"
    real_app.mkdir()
    shutil.copy2(DEPLOY, real_app / "deploy.sh")
    (real_app / "docker-compose.yml").write_text("services:\n  qr:\n    image: ok\n", encoding="utf-8")

    decoy_root = tmp_path / "decoy"
    decoy_app = decoy_root / "app"
    decoy_app.mkdir(parents=True)
    (decoy_app / "docker-compose.yml").write_text("services:\n  qr:\n    image: evil\n", encoding="utf-8")

    bash_env, trace = _make_docker_stub(tmp_path)
    result, calls = _run_deploy_script(
        "app/deploy.sh",
        tmp_path,
        bash_env,
        trace,
        extra_env={"CDPATH": str(decoy_root)},
    )
    assert result.returncode == 0, result.stderr
    assert calls, "Expected docker calls in real app dir"
    expected_pwd = str(real_app.resolve())
    assert all(line.startswith(f"{expected_pwd}|") for line in calls), calls


def test_deploy_handles_dash_prefixed_script_directory(tmp_path):
    dash_app = tmp_path / "-app"
    dash_app.mkdir()
    shutil.copy2(DEPLOY, dash_app / "deploy.sh")
    (dash_app / "docker-compose.yml").write_text("services:\n  qr:\n    image: ok\n", encoding="utf-8")

    bash_env, trace = _make_docker_stub(tmp_path)
    result, calls = _run_deploy_script("-app/deploy.sh", tmp_path, bash_env, trace)
    assert result.returncode == 0, result.stderr
    expected_pwd = str(dash_app.resolve())
    assert calls and all(line.startswith(f"{expected_pwd}|") for line in calls), calls


def test_deploy_rejects_missing_docker_compose_yml_before_docker(tmp_path):
    app_dir = tmp_path / "no-compose"
    app_dir.mkdir()
    shutil.copy2(DEPLOY, app_dir / "deploy.sh")

    bash_env, trace = _make_docker_stub(tmp_path)
    result, calls = _run_deploy_script(str(app_dir / "deploy.sh"), tmp_path, bash_env, trace)
    assert result.returncode == 1
    assert "docker-compose.yml" in result.stderr
    assert calls == []


def test_deploy_rejects_symlinked_docker_compose_yml_before_docker(tmp_path):
    outside = tmp_path / "outside.yml"
    outside.write_text("services:\n  qr:\n    image: evil\n", encoding="utf-8")
    app_dir = tmp_path / "sym-compose"
    app_dir.mkdir()
    shutil.copy2(DEPLOY, app_dir / "deploy.sh")
    (app_dir / "docker-compose.yml").symlink_to(outside)

    bash_env, trace = _make_docker_stub(tmp_path)
    result, calls = _run_deploy_script(str(app_dir / "deploy.sh"), tmp_path, bash_env, trace)
    assert result.returncode == 1
    assert "docker-compose.yml" in result.stderr
    assert calls == []


@pytest.mark.parametrize(
    "ps_output",
    [
        "qr-Upgrader   Exited (1) 2 seconds ago",
        "my-running-app   Exited (1) 2 seconds ago",
        "qr-code-maker   Up 5 seconds (unhealthy)",
        "qr-code-maker   Up 5 seconds\nhelper   Exited (137) 1 second ago",
    ],
)
def test_deploy_rejects_false_positive_container_names_and_unhealthy_states(tmp_path, ps_output):
    app_dir = tmp_path / "app"
    app_dir.mkdir()
    shutil.copy2(DEPLOY, app_dir / "deploy.sh")
    (app_dir / "docker-compose.yml").write_text("services:\n  qr:\n    image: ok\n", encoding="utf-8")

    bash_env, trace = _make_docker_stub(tmp_path, ps_output=ps_output)
    result, _calls = _run_deploy_script(
        str(app_dir / "deploy.sh"),
        tmp_path,
        bash_env,
        trace,
        ps_output=ps_output,
    )
    assert result.returncode == 1
    assert "Containers failed to start" in result.stderr


def test_deploy_falls_back_to_homebrew_paths_and_fails_loud_without_docker(tmp_path):
    if any(os.access(os.path.join(d, "docker"), os.X_OK) for d in ("/opt/homebrew/bin", "/usr/local/bin")):
        pytest.skip("docker binary present in a fallback PATH directory on this host")
    # Minimal caller PATH without docker: bash itself plus the only external tool deploy.sh
    # needs before its docker check.
    tool_dir = tmp_path / "bin"
    tool_dir.mkdir()
    for tool in ("bash", "dirname"):
        (tool_dir / tool).symlink_to(shutil.which(tool))
    app_dir = tmp_path / "app"
    app_dir.mkdir()
    shutil.copy2(DEPLOY, app_dir / "deploy.sh")
    (app_dir / "docker-compose.yml").write_text("services:\n  qr:\n    image: ok\n", encoding="utf-8")

    empty_env = tmp_path / "empty-env.sh"
    empty_env.write_text("", encoding="utf-8")
    trace = tmp_path / "docker.log"
    result, calls = _run_deploy_script(
        str(app_dir / "deploy.sh"), tmp_path, empty_env, trace, extra_env={"PATH": str(tool_dir)},
    )
    assert result.returncode == 127, result.stderr
    assert "docker not found in PATH" in result.stderr
    assert "/opt/homebrew/bin" in result.stderr and "/usr/local/bin" in result.stderr
    assert "QR Code Maker Deploy" not in result.stdout
    assert calls == []

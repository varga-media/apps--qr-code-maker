"""Exercise the deployment CLI without a Docker daemon."""

import os
import subprocess
from pathlib import Path

import pytest


DEPLOY = Path(__file__).resolve().parents[1] / "deploy.sh"


@pytest.fixture
def run_deploy(tmp_path):
    trace = tmp_path / "docker.log"
    bash_env = tmp_path / "docker-stub.sh"
    # A function takes precedence even if a broken deploy script rewrites PATH.
    bash_env.write_text(
        r"""docker() {
    printf '%s\n' "$*" >> "$DOCKER_TRACE"
    case "$1 $2" in
        'compose up')
            printf '%s\n' "$HOME" "$PATH" "$COMPOSE_PROJECT_NAME" "$PWD" >> "$DOCKER_TRACE"
            if (( BUILD_STATUS != 0 )); then
                printf '%s\n' 'compose build failed' >&2
                return "$BUILD_STATUS"
            fi
            ;;
        'compose ps') printf '%s\n' 'qr-code-maker Up' ;;
    esac
}
sleep() { :; }
""",
        encoding="utf-8",
    )

    def run(*args, build_status=0):
        trace.write_text("", encoding="utf-8")
        result = subprocess.run(
            [DEPLOY, *args],
            cwd=tmp_path,
            env={
                "PATH": os.defpath,
                "HOME": str(tmp_path / "Zuhause mit Leerzeichen"),
                "DOCKER_HOST": f"unix://{tmp_path / 'unused-docker.sock'}",
                "COMPOSE_PROJECT_NAME": "qr-test",
                "BASH_ENV": str(bash_env),
                "DOCKER_TRACE": str(trace),
                "BUILD_STATUS": str(build_status),
            },
            capture_output=True,
            encoding="utf-8",
            timeout=10,
        )
        return result, trace.read_text(encoding="utf-8").splitlines()

    return run


def test_help_exits_before_docker(run_deploy):
    for flag in ("-h", "--help"):
        result, calls = run_deploy(flag)
        assert calls == []
        assert result.returncode == 0
        assert "Usage: ./deploy.sh [prod]" in result.stdout
        assert "default: prod" in result.stdout
        assert result.stderr == ""


def test_pre_exits_before_touching_production(run_deploy):
    result, calls = run_deploy("pre")
    assert calls == []
    assert result.returncode == 2
    assert "No pre deployment is configured." in result.stderr
    assert result.stdout == ""


def test_invalid_arguments_exit_before_docker(run_deploy):
    cases = [
        (("",), "Invalid deployment environment."),
        (("pré",), "Invalid deployment environment."),
        (("../prod",), "Invalid deployment environment."),
        (("prod", "extra"), "Expected at most one argument."),
        (("--help", "prod"), "Expected at most one argument."),
    ]
    for args, message in cases:
        result, calls = run_deploy(*args)
        assert calls == [], args
        assert result.returncode == 2, args
        assert f"ERROR: {message}" in result.stderr, args
        assert "Usage:" in result.stderr, args
        assert result.stdout == "", args


def test_default_and_explicit_prod_use_the_caller_environment(run_deploy, tmp_path):
    default, calls = run_deploy()
    explicit, explicit_calls = run_deploy("prod")
    assert default.returncode == explicit.returncode == 0
    assert default.stderr == explicit.stderr == ""
    assert default.stdout == explicit.stdout
    assert "Environment: prod" in default.stdout
    assert "Deploy complete" in default.stdout
    assert calls == explicit_calls
    assert calls[2:7] == [
        "compose up -d --build --force-recreate",
        str(tmp_path / "Zuhause mit Leerzeichen"),
        os.defpath,
        "qr-test",
        str(DEPLOY.parent),
    ]


def test_compose_failure_remains_a_cli_error(run_deploy):
    result, calls = run_deploy("prod", build_status=42)
    assert result.returncode == 42
    assert "compose build failed" in result.stderr
    assert "Deploy complete" not in result.stdout
    assert "compose ps" not in calls

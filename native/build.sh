#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
build_engine() {
  cargo rustc --locked --release --lib -p studio-engine --features native --crate-type staticlib "$@"
}
case "${1:-check}" in
  check)
    build_engine
    cc -std=c11 -Werror -Wall -I native/include native/check.c target/release/libstudio_engine.a -lm -ldl -lpthread -o target/check-native
    target/check-native
    ;;
  ios)
    rustup target add aarch64-apple-ios aarch64-apple-ios-sim
    for platform in aarch64-apple-ios aarch64-apple-ios-sim; do
      build_engine --target "$platform"
      archive="target/$platform/release/libstudio_engine.a"
      test -s "$archive"
      grep -aq '_studio_advance' "$archive"
    done
    if command -v xcodebuild >/dev/null; then
      xcodebuild -create-xcframework \
        -library target/aarch64-apple-ios/release/libstudio_engine.a -headers native/include \
        -library target/aarch64-apple-ios-sim/release/libstudio_engine.a -headers native/include \
        -output "target/GameStudio-$(date +%s).xcframework"
    fi
    ;;
  *) echo 'Use check or ios' >&2; exit 1 ;;
esac

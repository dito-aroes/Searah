#!/bin/sh
# Uji logika inti dan cetak rute contoh (perlu toolchain Swift).
set -e
cd "$(dirname "$0")/.."
(cd Core && swift test 2>&1 | tail -25)
mkdir -p /tmp/sgdemo && { echo "import Foundation"; cat tools/demo.swift; } > /tmp/sgdemo/main.swift
swiftc Core/Sources/SGCore/*.swift /tmp/sgdemo/main.swift -o /tmp/sgdemo/demo && /tmp/sgdemo/demo

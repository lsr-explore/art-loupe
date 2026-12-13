#!/bin/sh

failed_checks=
for check in format:check lint lint:css lint:md i18n:check typecheck knip depcruise traceability:check contrast:check test:coverage; do
  printf '\nRunning pnpm %s\n' "$check"
  if ! pnpm "$check"; then
    failed_checks="$failed_checks $check"
  fi
done

if [ -n "$failed_checks" ]; then
  printf '\nFailed checks:%s\n' "$failed_checks" >&2
  exit 1
fi

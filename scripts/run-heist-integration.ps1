$ErrorActionPreference = "Stop"

if (Test-Path ".env.test.local") {
  Get-Content ".env.test.local" | ForEach-Object {
    if ($_ -match "^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$") {
      [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2].Trim(), "Process")
    }
  }
}

if (-not $env:TEST_SUPABASE_ANON_KEY -or -not $env:TEST_SUPABASE_SERVICE_ROLE_KEY) {
  $statusLines = pnpm exec supabase status -o env 2>$null
  foreach ($line in $statusLines) {
    if ($line -match '^ANON_KEY="?([^"]+)"?$') { $env:TEST_SUPABASE_ANON_KEY = $Matches[1] }
    if ($line -match '^SERVICE_ROLE_KEY="?([^"]+)"?$') { $env:TEST_SUPABASE_SERVICE_ROLE_KEY = $Matches[1] }
    if ($line -match '^API_URL="?([^"]+)"?$' -and -not $env:TEST_SUPABASE_URL) { $env:TEST_SUPABASE_URL = $Matches[1] }
  }
}

$url = $env:TEST_SUPABASE_URL
if (-not $url) { $url = $env:VITE_SUPABASE_URL }
if (-not $url) { $url = "http://127.0.0.1:54321" }
if ($url -notmatch "^http://(127\.0\.0\.1|localhost):54321") {
  throw "Safety check failed: TEST_SUPABASE_URL must point to local Supabase (127.0.0.1:54321)."
}
if ($env:R2_BUCKET_NAME -and $env:R2_BUCKET_NAME -ne "pentafest-test-images") {
  throw "Safety check failed: R2_BUCKET_NAME must be pentafest-test-images."
}

node scripts/test-heist-integration.mjs

<#
.SYNOPSIS
  Puts DATABASE_URL and DIRECT_DATABASE_URL back into the Vercel project
  after a Supabase database password reset.

.DESCRIPTION
  Run this immediately after resetting the password in Supabase. Between the
  reset and the redeploy that follows this script, the live site is down: the
  running deployment carries the old password baked in.

  The password is read from a masked prompt and piped straight into
  `vercel env add`, so it is never echoed, never written to a file, and never
  appears in the shell history. Everything else in the connection string is
  public and is filled in here:

    project ref  qcpzxywgzrqnvcfqoprp
    region       aws-1-eu-west-1
    DATABASE_URL         transaction pooler, port 6543 - what the serverless
                         app uses on every request
    DIRECT_DATABASE_URL  session pooler, port 5432 - migrations and scripts,
                         which transaction mode cannot run

  Neither variable is marked Sensitive. That flag is write-only: it is what
  made both of these unreadable to their own owner and unrecoverable without
  a password reset. Mark them Sensitive only once the value is stored
  somewhere you can still get at it.

.EXAMPLE
  cd "C:\Users\gispr\CLAUDE WEB\afro-beach-mtl"
  .\scripts\dev\restore-vercel-db-env.ps1
#>

$ErrorActionPreference = 'Stop'

$ref    = 'qcpzxywgzrqnvcfqoprp'
$host4  = 'aws-1-eu-west-1.pooler.supabase.com'

# Reach the API before asking for anything. A DNS blip once failed both the
# remove and the add after the password had already been typed, which wasted
# the entry and left the variables half-considered. Checking first costs a
# second and makes the failure legible.
Write-Host 'Checking the Vercel API is reachable...' -ForegroundColor DarkGray
npx vercel whoami 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
  throw 'Cannot reach api.vercel.com. Check the connection and run this again; nothing was changed.'
}

Write-Host ''
Write-Host 'Paste the NEW Supabase database password. It will not be shown.' -ForegroundColor Cyan
$secure = Read-Host 'New database password' -AsSecureString
$plain  = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
            [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))

if ([string]::IsNullOrWhiteSpace($plain)) { throw 'No password entered; nothing was changed.' }

# Percent-encoded, because a password with @ : / or ? in it would otherwise
# cut the connection string in half.
$enc = [uri]::EscapeDataString($plain)

# The query string on 6543 is not optional. Supavisor in transaction mode
# hands a different backend connection to each statement, so Prisma's prepared
# statements collide and every query dies with
#   42P05: prepared statement "s0" already exists
# which is exactly how the first attempt at this failed. pgbouncer=true turns
# prepared statements off; connection_limit=1 keeps a serverless instance from
# opening a pool behind a pooler. The session pooler on 5432 holds one backend
# per connection, so it needs neither.
$targets = @(
  @{ Name = 'DATABASE_URL';        Port = '6543'; Query = '?pgbouncer=true&connection_limit=1'; What = 'transaction pooler, used by the app' },
  @{ Name = 'DIRECT_DATABASE_URL'; Port = '5432'; Query = '';                                   What = 'session pooler, used by migrations' }
)

foreach ($t in $targets) {
  $url = "postgresql://postgres.${ref}:${enc}@${host4}:$($t.Port)/postgres$($t.Query)"

  # Remove first: `env add` on a name that already exists in the same scope
  # fails rather than replacing. A name that is not there makes this a no-op,
  # so the failure is ignored on purpose.
  Write-Host ''
  Write-Host "Removing any existing $($t.Name)..." -ForegroundColor DarkGray
  try { npx vercel env rm $t.Name production --yes 2>$null } catch { }

  Write-Host "Adding $($t.Name) - $($t.What)" -ForegroundColor Cyan
  $url | npx vercel env add $t.Name production
  if ($LASTEXITCODE -ne 0) { throw "Failed to add $($t.Name)." }
}

Remove-Variable plain, enc, url -ErrorAction SilentlyContinue

Write-Host ''
Write-Host 'Both variables are set. Tell Claude, who will deploy and verify.' -ForegroundColor Green
Write-Host 'The site stays down until that deploy completes.' -ForegroundColor Yellow

$ErrorActionPreference = 'Stop'

$repositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$archivePath = Join-Path ([System.IO.Path]::GetTempPath()) (
    'putback-embarko-{0}.tar.gz' -f [Guid]::NewGuid().ToString('N')
)

if (-not (Get-Command tar.exe -ErrorAction SilentlyContinue)) {
    throw 'Windows tar.exe is required to create the Embarko source archive.'
}

$excludes = @(
    '--exclude=.git',
    '--exclude=.code0',
    '--exclude=.embarko',
    '--exclude=.embarko-base',
    '--exclude=node_modules',
    '--exclude=.env*',
    '--exclude=**/.env*',
    '--exclude=dist',
    '--exclude=coverage',
    '--exclude=test-results',
    '--exclude=playwright-report',
    '--exclude=.playwright',
    '--exclude=docs',
    '--exclude=tests',
    '--exclude=client/e2e',
    '--exclude=AGENTS.md',
    '--exclude=PROJECT_CHECKLIST.md',
    '--exclude=DESIGN.md',
    '--exclude=README.md',
    '--exclude=playwright.config.js',
    '--exclude=jest.config.cjs',
    '--exclude=render.yaml',
    '--exclude=client/vercel.json',
    '--exclude=*.log',
    '--exclude=Dockerfile'
)

& tar.exe -czf $archivePath @excludes -C $repositoryRoot .
if ($LASTEXITCODE -ne 0) {
    throw 'tar.exe failed to create the Embarko source archive.'
}

$entries = & tar.exe -tzf $archivePath
if ($LASTEXITCODE -ne 0) {
    Remove-Item -LiteralPath $archivePath -Force
    throw 'Could not verify the Embarko source archive.'
}

$excludedPathPattern = '(^|/)(\.env[^/]*|node_modules|\.git|\.code0|\.embarko|docs|tests|coverage|test-results|playwright-report)(/|$)'
$unexpectedEntries = @($entries | Where-Object { $_ -match $excludedPathPattern })
if ($unexpectedEntries.Count -gt 0) {
    Remove-Item -LiteralPath $archivePath -Force
    throw ('Archive contains excluded paths: ' + ($unexpectedEntries -join ', '))
}

$sizeInMegabytes = (Get-Item -LiteralPath $archivePath).Length / 1MB
Write-Output "Archive: $archivePath"
Write-Output ('Size: {0:N2} MB' -f $sizeInMegabytes)
Write-Output ('Files: {0}' -f $entries.Count)

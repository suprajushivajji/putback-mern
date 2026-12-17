$ErrorActionPreference = 'Stop'

$repositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$deploymentFolder = Join-Path $repositoryRoot 'putback-deploy'
if (Test-Path -LiteralPath $deploymentFolder) {
    throw 'putback-deploy already exists. Review it before preparing another copy.'
}

$files = @(
    'client\index.html',
    'client\package.json',
    'client\package-lock.json',
    'client\vite.config.js',
    'server\app.js',
    'server\index.js',
    'server\package.json',
    'server\package-lock.json'
)
$directories = @(
    'client\src',
    'client\public',
    'server\ai',
    'server\auth',
    'server\config',
    'server\lib',
    'server\models',
    'server\routes',
    'server\scripts',
    'server\utils',
    'server\verification'
)

foreach ($relativePath in $files + $directories) {
    if (-not (Test-Path -LiteralPath (Join-Path $repositoryRoot $relativePath))) {
        throw "Required deployment source is missing: $relativePath"
    }
}

$forbiddenSourcePaths = @()
foreach ($relativePath in $directories) {
    $sourceDirectory = Join-Path $repositoryRoot $relativePath
    $forbiddenSourcePaths += Get-ChildItem -LiteralPath $sourceDirectory -Recurse -Force |
        Where-Object {
            $_.Name -match '^\.env($|\.)' -or
            $_.Name -in @('node_modules', '.git', '.code0', '.embarko', 'dist', 'coverage')
        } |
        ForEach-Object { $_.FullName }
}
if ($forbiddenSourcePaths.Count -gt 0) {
    throw ('Deployment sources include excluded paths: ' + ($forbiddenSourcePaths -join ', '))
}

New-Item -ItemType Directory -Path $deploymentFolder | Out-Null

foreach ($relativePath in $files) {
    $sourcePath = Join-Path $repositoryRoot $relativePath
    $targetPath = Join-Path $deploymentFolder $relativePath
    New-Item -ItemType Directory -Path (Split-Path $targetPath -Parent) -Force | Out-Null
    Copy-Item -LiteralPath $sourcePath -Destination $targetPath
}

foreach ($relativePath in $directories) {
    $sourcePath = Join-Path $repositoryRoot $relativePath
    $targetPath = Join-Path $deploymentFolder $relativePath
    New-Item -ItemType Directory -Path $targetPath -Force | Out-Null
    Get-ChildItem -LiteralPath $sourcePath -Force |
        ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $targetPath -Recurse -Force }
}

$sourceManifest = Get-Content -Raw (Join-Path $repositoryRoot 'package.json') | ConvertFrom-Json
$clientManifest = Get-Content -Raw (Join-Path $repositoryRoot 'client\package.json') | ConvertFrom-Json
$serverManifest = Get-Content -Raw (Join-Path $repositoryRoot 'server\package.json') | ConvertFrom-Json
$mergedDeps = [ordered]@{}
foreach ($prop in $serverManifest.dependencies.PSObject.Properties) {
    $mergedDeps[$prop.Name] = $prop.Value
}
foreach ($prop in $clientManifest.dependencies.PSObject.Properties) {
    $mergedDeps[$prop.Name] = $prop.Value
}
foreach ($prop in $clientManifest.devDependencies.PSObject.Properties) {
    if ($prop.Name -in @('@vitejs/plugin-react', 'shadcn', 'vite')) {
        $mergedDeps[$prop.Name] = $prop.Value
    }
}
$deploymentManifest = [ordered]@{
    name = $sourceManifest.name
    version = $sourceManifest.version
    private = $true
    description = $sourceManifest.description
    type = $sourceManifest.type
    scripts = [ordered]@{
        build = 'vite build --config client/vite.config.js client'
        start = 'node server/index.js'
    }
    dependencies = $mergedDeps
    engines = [ordered]@{ node = '>=22.0.0' }
}
$manifestJson = (ConvertTo-Json -InputObject $deploymentManifest -Depth 5) -replace '\\u003e', '>'
$utf8WithoutBom = [System.Text.UTF8Encoding]::new($false)
[System.IO.File]::WriteAllText(
    (Join-Path $deploymentFolder 'package.json'),
    $manifestJson + [Environment]::NewLine,
    $utf8WithoutBom
)

$entries = Get-ChildItem -LiteralPath $deploymentFolder -Recurse -Force
$forbiddenDeploymentPaths = @(
    $entries | Where-Object {
        $_.Name -match '^\.env($|\.)' -or
        $_.Name -in @('node_modules', '.git', '.code0', '.embarko', 'dist', 'coverage', 'docs', 'tests')
    }
)
if ($forbiddenDeploymentPaths.Count -gt 0) {
    throw ('Prepared folder contains excluded paths: ' +
        (($forbiddenDeploymentPaths | ForEach-Object { $_.FullName }) -join ', '))
}

$secretPatterns = @(
    'emb_[A-Za-z0-9]{32,}',
    'sk-or-v1-[A-Za-z0-9]{20,}',
    'mongodb(?:\+srv)?:\/\/[^/\s:]+:[^/\s@]+@',
    '-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----'
)
$textExtensions = @('.js', '.jsx', '.css', '.html', '.json', '.svg', '.md', '.txt')
$secretFiles = @()
foreach ($file in $entries | Where-Object { -not $_.PSIsContainer -and $textExtensions -contains $_.Extension }) {
    $content = Get-Content -Raw -LiteralPath $file.FullName
    if ($secretPatterns | Where-Object { $content -match $_ }) {
        $secretFiles += $file.FullName
    }
}
if ($secretFiles.Count -gt 0) {
    throw ('Potential credentials found in deployment files: ' + ($secretFiles -join ', '))
}

$fileCount = @($entries | Where-Object { -not $_.PSIsContainer }).Count
Write-Output "Deployment folder: $deploymentFolder"
Write-Output "Files: $fileCount"
Write-Output 'Excluded-path and secret-pattern checks: passed'

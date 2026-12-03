[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$owner = 'quinteroer'
$repoName = 'gdop-math-visualizer'
$expectedRemote = "https://github.com/$owner/$repoName.git"
$projectRoot = $PSScriptRoot

function Invoke-GitChecked {
    param([string[]]$Arguments)
    & git -C $projectRoot @Arguments
    if ($LASTEXITCODE -ne 0) { throw 'Git command failed. No further publishing steps were attempted.' }
}

# Check connectivity before requesting credentials or making any remote changes.
try {
    Invoke-WebRequest -Uri 'https://api.github.com' -Method Head -UseBasicParsing -TimeoutSec 15 | Out-Null
} catch {
    throw 'Cannot reach GitHub from this terminal. Run this script from a terminal with internet access.'
}

$token = $null
$headers = $null
try {
    if (Get-Command gh -ErrorAction SilentlyContinue) {
        $token = (& gh auth token 2>$null | Out-String).Trim()
        if ($LASTEXITCODE -ne 0) { $token = $null }
    }
    if (-not $token) {
        $credentialLines = "protocol=https`nhost=github.com`nusername=$owner`n`n" | & git -C $projectRoot credential fill
        if ($LASTEXITCODE -ne 0) { throw 'Sign into GitHub using Git Credential Manager or gh auth login, then rerun this script.' }
        $credential = @{}
        foreach ($line in $credentialLines) {
            $parts = $line -split '=', 2
            if ($parts.Count -eq 2) { $credential[$parts[0]] = $parts[1] }
        }
        $token = $credential['password']
        $credential.Clear()
        $credentialLines = $null
    }
    if (-not $token) { throw 'No GitHub login was found. Sign in with Git Credential Manager or gh auth login.' }
    $headers = @{
        Authorization = "Bearer $token"
        Accept = 'application/vnd.github+json'
        'X-GitHub-Api-Version' = '2022-11-28'
        'User-Agent' = 'gdop-math-visualizer-publisher'
    }
    $account = Invoke-RestMethod -Uri 'https://api.github.com/user' -Headers $headers
    if ($account.login -ne $owner) { throw "The active GitHub login is not $owner. Switch accounts before publishing." }

    $hasRemote = @(& git -C $projectRoot remote) -contains 'origin'
    $remote = if ($hasRemote) { & git -C $projectRoot remote get-url origin } else { $null }
    if ($hasRemote -and $remote -ne $expectedRemote) { throw 'This project has a different remote. Publishing stopped.' }
    $repo = $null
    try {
        $repo = Invoke-RestMethod -Uri "https://api.github.com/repos/$owner/$repoName" -Headers $headers
    } catch {
        if ([int]$_.Exception.Response.StatusCode -ne 404) { throw }
    }
    if ($repo -and -not $hasRemote) { throw 'That repository name already exists. No existing repository was changed.' }
    if (-not $repo) {
        $body = @{name=$repoName;description='Animated mathematical walkthrough of six GCP placement algorithms, with 1080p video export';private=$false;auto_init=$false} | ConvertTo-Json
        $repo = Invoke-RestMethod -Method Post -Uri 'https://api.github.com/user/repos' -Headers $headers -ContentType 'application/json' -Body $body
    }
    if ($repo.full_name -ne "$owner/$repoName") { throw 'The created repository did not match the requested project.' }
    if (-not $hasRemote) { Invoke-GitChecked -Arguments @('remote','add','origin',$expectedRemote) }
    Invoke-GitChecked -Arguments @('push','--set-upstream','origin','main')

    $pagesUri = "https://api.github.com/repos/$owner/$repoName/pages"
    $pages = $null
    try { $pages = Invoke-RestMethod -Uri $pagesUri -Headers $headers }
    catch { if ([int]$_.Exception.Response.StatusCode -ne 404) { throw } }
    $pagesBody = @{build_type='legacy';source=@{branch='main';path='/'}} | ConvertTo-Json -Depth 4
    if ($pages) {
        Invoke-RestMethod -Method Put -Uri $pagesUri -Headers $headers -ContentType 'application/json' -Body $pagesBody | Out-Null
    } else {
        Invoke-RestMethod -Method Post -Uri $pagesUri -Headers $headers -ContentType 'application/json' -Body $pagesBody | Out-Null
    }
    Write-Host "Repository: https://github.com/$owner/$repoName"
    Write-Host "Website: https://$owner.github.io/$repoName/"
    Write-Host 'GitHub Pages may take a few minutes to finish deploying.'
} finally {
    if ($headers) { $headers.Clear() }
    $token = $null
}

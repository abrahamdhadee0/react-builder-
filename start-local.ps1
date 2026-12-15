param(
  [Parameter(Position = 0)][ValidateSet('config','discovery','account','workspace','intelligence','gateway')][string]$Service,
  [switch]$InfraOnly
)
$root = $PSScriptRoot
$target = $Service
. (Join-Path $root 'load-env.ps1') -Service $(switch ($target) { 'account' {'account'} 'workspace' {'workspace'} 'intelligence' {'intelligence'} default {'none'} })
if ($InfraOnly) { docker compose --env-file (Join-Path $root 'k8s\.env') up -d; return }
if (-not $target) { Write-Host 'Usage: .\start-local.ps1 <config|discovery|account|workspace|intelligence|gateway> | -InfraOnly'; return }
$env:JAVA_TOOL_OPTIONS = '-Duser.timezone=Asia/Kolkata'
$dir = @{ config='config-service'; discovery='discovery-service'; account='account-service'; workspace='workspace-service'; intelligence='intelligence-service'; gateway='api-gateway' }[$target]
Set-Location (Join-Path $root $dir)
if (Test-Path '.\mvnw.cmd') { .\mvnw.cmd spring-boot:run } else { mvn spring-boot:run }

<#
 Starts one service locally with k8s/.env loaded.
   .\start-local.ps1 config|discovery|account|workspace|intelligence|gateway
 Run each in its own terminal, in this order: config, discovery, account, workspace, intelligence, gateway.
 Add -InfraOnly to just start Postgres + Redis via docker compose.
#>
param(
  [Parameter(Position = 0)][ValidateSet('config','discovery','account','workspace','intelligence','gateway')][string]$Service,
  [switch]$InfraOnly
)
$root = $PSScriptRoot
. (Join-Path $root 'load-env.ps1') -Service $(switch ($Service) { 'account' {'account'} 'workspace' {'workspace'} 'intelligence' {'intelligence'} default {'none'} })
if ($InfraOnly) { docker compose --env-file (Join-Path $root 'k8s\.env') up -d; return }
if (-not $Service) { Write-Host 'Usage: .\start-local.ps1 <config|discovery|account|workspace|intelligence|gateway> | -InfraOnly'; return }
$dir = @{ config='config-service'; discovery='discovery-service'; account='account-service'; workspace='workspace-service'; intelligence='intelligence-service'; gateway='api-gateway' }[$Service]
Set-Location (Join-Path $root $dir)
.\mvnw.cmd spring-boot:run

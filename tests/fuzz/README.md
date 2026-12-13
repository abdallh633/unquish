# tests/fuzz

fast-check fuzz tests. They use a fixed seed, so every run is the same. For a longer search in PowerShell:

```powershell
$env:FUZZ_RUNS = 5000; $env:FUZZ_SEED = 1; npx vitest run tests/fuzz; Remove-Item Env:FUZZ_RUNS, Env:FUZZ_SEED
```

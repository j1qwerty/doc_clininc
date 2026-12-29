# Synthetic InputRouterService tests

Run from the repository root on Windows with the .NET 10 SDK:

```powershell
dotnet run --project tools/routing-tests/RoutingTests.csproj -c Release
```

The console project links the production service source but uses only synthetic strokes and dispatch callbacks. It does not create an Interception context or call filter, receive, or send APIs.

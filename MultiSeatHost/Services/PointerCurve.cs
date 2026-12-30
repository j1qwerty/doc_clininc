namespace MultiSeatHost.Services;

/// <summary>Supported pointer acceleration curves for routed assistant mice.</summary>
public enum PointerCurveMode
{
    Linear,
    WindowsEpp,
    Natural
}

/// <summary>
/// Zero-dependency pointer response helper for raw Interception mouse deltas.
/// Supports rolling velocity tracking, Windows Enhance Pointer Precision (5-point piecewise linear),
/// Raw Accel Natural (exponential asymptotic), sub-pixel accumulation, and optional soft target slowdown.
/// </summary>
public sealed class PointerCurve
{
    public const double TargetSlowdownFactor = 0.6;
    private const double IdleResetMs = 80.0;
    private const int HistorySize = 4;

    // Default Windows 10/11 Enhance Pointer Precision control points (16.16 fixed-point values converted to doubles).
    // Scaled to a practical normalized counts/ms speed domain so slow hand moves stay precise and flicks travel smoothly.
    private static readonly double[] EppX = [0.0, 0.431961, 1.250000, 3.860000, 40.0];
    private static readonly double[] EppY = [0.0, 1.370000, 5.299999, 18.745000, 200.0];

    private readonly double[] speeds = new double[HistorySize];
    private int count;
    private int index;
    private double lastTimeMs = -1;
    private int lastSignX, lastSignY;
    private double remX, remY;

    public PointerCurveMode Mode { get; private set; }
    public double BaseSensitivity { get; private set; }
    public bool TargetSlowdown { get; private set; }

    public PointerCurve(PointerCurveMode mode = PointerCurveMode.WindowsEpp, double sensitivity = 1.0, bool targetSlowdown = true)
    {
        Mode = mode;
        BaseSensitivity = Math.Clamp(double.IsFinite(sensitivity) ? sensitivity : 1.0, 0.2, 4.0);
        TargetSlowdown = targetSlowdown;
    }

    public static PointerCurveMode ParseMode(string? value) => value?.Trim().ToLowerInvariant() switch
    {
        "linear" => PointerCurveMode.Linear,
        "natural" => PointerCurveMode.Natural,
        "epp" or "windows" or "windowsepp" => PointerCurveMode.WindowsEpp,
        _ => PointerCurveMode.WindowsEpp
    };

    public static string ModeId(PointerCurveMode mode) => mode switch
    {
        PointerCurveMode.Linear => "linear",
        PointerCurveMode.Natural => "natural",
        _ => "epp"
    };

    public void Reset()
    {
        Array.Clear(speeds);
        count = index = 0;
        lastTimeMs = -1;
        lastSignX = lastSignY = 0;
        remX = remY = 0;
    }

    /// <summary>
    /// Computes scaled sub-pixel-accumulated movement deltas for one raw mouse packet.
    /// </summary>
    public (double Dx, double Dy) Apply(int rawX, int rawY, double timeMs, bool overTarget = false)
    {
        if (rawX == 0 && rawY == 0) return (0, 0);

        double dt = lastTimeMs < 0 ? 8.0 : timeMs - lastTimeMs;
        lastTimeMs = timeMs;

        int signX = Math.Sign(rawX), signY = Math.Sign(rawY);
        bool reversed = (lastSignX != 0 && signX != 0 && signX != lastSignX)
                     || (lastSignY != 0 && signY != 0 && signY != lastSignY);
        if (dt <= 0 || dt > IdleResetMs || reversed)
        {
            Array.Clear(speeds);
            count = index = 0;
            if (dt <= 0 || dt > IdleResetMs) dt = 8.0;
        }
        dt = Math.Clamp(dt, 1.0, 40.0);
        if (signX != 0) lastSignX = signX;
        if (signY != 0) lastSignY = signY;

        double mag = Math.Sqrt((double)rawX * rawX + (double)rawY * rawY);
        double instantSpeed = mag / dt; // counts per ms

        speeds[index] = instantSpeed;
        index = (index + 1) % HistorySize;
        if (count < HistorySize) count++;

        double avgSpeed = 0;
        for (int i = 0; i < count; i++) avgSpeed += speeds[i];
        avgSpeed /= count;

        double gain = ComputeGain(avgSpeed) * BaseSensitivity;
        if (TargetSlowdown && overTarget) gain *= TargetSlowdownFactor;

        double fx = rawX * gain + remX;
        double fy = rawY * gain + remY;
        // Preserve full precision for floating-point consumers while keeping tiny sub-pixel remainder bounded.
        remX = fx - Math.Truncate(fx * 100.0) / 100.0;
        remY = fy - Math.Truncate(fy * 100.0) / 100.0;
        return (fx - remX, fy - remY);
    }

    public double ComputeGain(double countsPerMs)
    {
        double v = Math.Max(0, countsPerMs);
        return Mode switch
        {
            PointerCurveMode.Linear => 1.0,
            PointerCurveMode.WindowsEpp => EvaluateEppGain(v),
            PointerCurveMode.Natural => EvaluateNaturalGain(v),
            _ => 1.0
        };
    }

    /// <summary>
    /// Normalized 5-point piecewise-linear interpolation modeled on Windows SmoothMouseXCurve/SmoothMouseYCurve.
    /// Returns a multiplier around ~0.55x at very slow speeds and ramping smoothly up to ~2.4x on fast flicks.
    /// </summary>
    private static double EvaluateEppGain(double v)
    {
        if (v <= 0) return 0.55;
        double y;
        if (v >= EppX[^1])
        {
            double slope = (EppY[^1] - EppY[^2]) / (EppX[^1] - EppX[^2]);
            y = EppY[^1] + (v - EppX[^1]) * slope;
        }
        else
        {
            int i = 0;
            while (i < EppX.Length - 2 && v > EppX[i + 1]) i++;
            double t = (v - EppX[i]) / (EppX[i + 1] - EppX[i]);
            y = EppY[i] + t * (EppY[i + 1] - EppY[i]);
        }
        // Normalize raw EPP output/input ratio into a balanced desktop WebView multiplier range.
        double ratio = y / Math.Max(v, 0.05);
        return Math.Clamp(ratio * 0.24, 0.55, 2.4);
    }

    /// <summary>
    /// Raw Accel Natural curve: smooth exponential approach from low precision floor to bounded cap.
    /// </summary>
    private static double EvaluateNaturalGain(double v)
    {
        const double floor = 0.6;
        const double cap = 2.2;
        const double offset = 0.12;
        const double accel = 1.15;
        double excess = Math.Max(0, v - offset);
        return floor + (cap - floor) * (1.0 - Math.Exp(-accel * excess));
    }
}

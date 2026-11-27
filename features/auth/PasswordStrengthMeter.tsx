'use client';

interface PasswordStrengthMeterProps {
  password: string;
}

export function evaluatePasswordStrength(password: string) {
  let score = 0;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  const labels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];
  const classes = ['', 'is-weak', 'is-fair', 'is-good', 'is-strong'];
  return {
    score,
    label: password.length === 0 ? 'Min 10 chars, upper, lower, number, symbol' : labels[score],
    barClass: classes[score],
  };
}

export default function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const { score, label, barClass } = evaluatePasswordStrength(password);

  return (
    <div className="za-strength" aria-live="polite">
      <div className="za-strength__bars">
        {[1, 2, 3, 4].map((step) => (
          <span
            key={step}
            className={`za-strength__bar${score >= step ? ` ${barClass}` : ''}`}
          />
        ))}
      </div>
      <div className="za-strength__meta">
        <span>Password strength</span>
        <span>{label}</span>
      </div>
    </div>
  );
}

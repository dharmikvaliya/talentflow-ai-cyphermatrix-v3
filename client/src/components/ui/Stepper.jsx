import React from 'react';
import { Check } from 'lucide-react';

export default function Stepper({ steps = [], currentStep = 1 }) {
  return (
    <div
      role="navigation"
      aria-label="Progress steps"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        padding: '16px 24px',
        background: 'var(--bg-card)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg)',
        marginBottom: 'var(--space-6)',
        overflowX: 'auto'
      }}
    >
      {steps.map((step, idx) => {
        const stepNum = idx + 1;
        const isCompleted = stepNum < currentStep;
        const isActive = stepNum === currentStep;

        return (
          <React.Fragment key={step.id || stepNum}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.8125rem',
                  fontWeight: 600,
                  background: isCompleted
                    ? 'var(--success)'
                    : isActive
                      ? 'var(--primary)'
                      : 'var(--bg-subtle)',
                  color: isCompleted || isActive ? '#FFFFFF' : 'var(--text-muted)',
                  border: isActive ? '2px solid var(--primary-border)' : '1px solid transparent'
                }}
              >
                {isCompleted ? <Check size={14} /> : stepNum}
              </div>
              <div>
                <div
                  style={{
                    fontSize: '0.875rem',
                    fontWeight: isActive || isCompleted ? 600 : 500,
                    color: isActive || isCompleted ? 'var(--text-main)' : 'var(--text-muted)'
                  }}
                >
                  {step.title}
                </div>
                {step.subtitle && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {step.subtitle}
                  </div>
                )}
              </div>
            </div>

            {idx < steps.length - 1 && (
              <div
                style={{
                  flex: 1,
                  minWidth: '24px',
                  height: '1px',
                  background: isCompleted ? 'var(--success)' : 'var(--border)'
                }}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

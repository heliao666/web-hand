import React from 'react';
import './Input.css';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  error?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ prefix, suffix, error, className = '', ...props }, ref) => {
    return (
      <div className={`input-wrapper ${error ? 'input-error' : ''} ${className}`}>
        {prefix && <span className="input-prefix">{prefix}</span>}
        <input ref={ref} className="input-field" {...props} />
        {suffix && <span className="input-suffix">{suffix}</span>}
      </div>
    );
  }
);

Input.displayName = 'Input';

import React, { useState } from 'react';
import { apiCall } from '../api/client';

export default function AuthView({ onAuthSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' or 'signup'
  const [email, setEmail] = useState('');
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('customer'); // 'customer', 'shopkeeper', 'delivery'

  // OTP Verification States
  const [otpMode, setOtpMode] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [tempAuthData, setTempAuthData] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Rider Compliance States
  const [licenseNumber, setLicenseNumber] = useState('');
  const [licensePhoto, setLicensePhoto] = useState('');
  const [vehicleType, setVehicleType] = useState('bicycle'); // bicycle, scooter, motorcycle, auto, car
  const [rcNumber, setRcNumber] = useState('');
  const [rcPhoto, setRcPhoto] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [vehiclePhoto, setVehiclePhoto] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    try {
      if (mode === 'signup') {
        let riderData = {};
        if (role === 'delivery') {
          if (!licenseNumber || !licensePhoto || !vehicleType || !vehicleNumber || !vehiclePhoto) {
            setErrorMsg('All rider credentials and photos are mandatory.');
            return;
          }
          if (vehicleType !== 'bicycle' && (!rcNumber || !rcPhoto)) {
            setErrorMsg('RC number and RC photo are required for motorized vehicles.');
            return;
          }
          riderData = {
            licenseNumber,
            licensePhoto,
            vehicleType,
            rcNumber: vehicleType !== 'bicycle' ? rcNumber : '',
            rcPhoto: vehicleType !== 'bicycle' ? rcPhoto : '',
            vehicleNumber,
            vehiclePhoto
          };
        }

        const signupData = {
          name: name.trim() || 'New User',
          email: email.trim().toLowerCase(),
          password,
          phone: phone.trim(),
          role,
          ...riderData
        };

        const res = await apiCall('/api/auth/signup-request', 'POST', signupData);
        /*
        // OTP Verification Step - Commented Out as requested
        if (res.requiresOtp) {
          setOtpMode(true);
          setTempAuthData({
            email: res.email,
            phone: res.phone,
            action: 'signup',
            signupData
          });
        }
        */
        onAuthSuccess(res);
      } else {
        const res = await apiCall('/api/auth/login-request', 'POST', {
          emailOrPhone: emailOrPhone.trim(),
          password
        });
        /*
        // OTP Verification Step - Commented Out as requested
        if (res.requiresOtp) {
          setOtpMode(true);
          setTempAuthData({
            email: res.email,
            phone: res.phone,
            action: 'login'
          });
        }
        */
        onAuthSuccess(res);
      }
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Authentication request failed.');
    }
  };

  /*
  // OTP Verification Handler - Commented Out as requested
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    
    try {
      const user = await apiCall('/api/auth/verify-otp', 'POST', {
        email: tempAuthData.email,
        phone: tempAuthData.phone,
        code: otpCode.trim(),
        action: tempAuthData.action,
        signupData: tempAuthData.signupData
      });
      
      setOtpMode(false);
      setOtpCode('');
      setTempAuthData(null);
      onAuthSuccess(user);
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Invalid or expired OTP code.');
    }
  };
  */

  return (
    <section id="auth-view" className="view-section active">
      <div className="auth-container">
        {/* OTP Screen Overlay - Commented Out as requested */}
        {/* 
        otpMode ? (
          <form id="otp-form" onSubmit={handleVerifyOtp}>
            ...
          </form>
        ) : 
        */}

        <>
          <div className="auth-header">
            <h2>{mode === 'login' ? 'Welcome to QuickShopp' : 'Join QuickShopp Ecosystem'}</h2>
            <p id="auth-subtitle">
              {mode === 'login'
                ? 'Log in to order fresh meals, groceries, and more.'
                : 'Create an account to start buying, selling, or delivering.'}
            </p>
          </div>

          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-toggle ${mode === 'login' ? 'active' : ''}`}
              onClick={() => { setMode('login'); setErrorMsg(''); }}
            >
              Log In
            </button>
            <button
              type="button"
              className={`auth-toggle ${mode === 'signup' ? 'active' : ''}`}
              onClick={() => { setMode('signup'); setErrorMsg(''); }}
            >
              Sign Up
            </button>
          </div>

          {errorMsg && (
            <div className="auth-error-msg" style={{ background: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', padding: '0.75rem', borderRadius: 'var(--radius-sm)', marginBottom: '1.25rem', fontSize: '0.85rem', textAlign: 'center', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
              {errorMsg}
            </div>
          )}

          <form id="auth-form" onSubmit={handleSubmit}>
            {/* Name (Only visible during Signup) */}
            {mode === 'signup' && (
              <div className="form-group" id="group-signup-name">
                <label htmlFor="auth-name">Full Name</label>
                <input
                  type="text"
                  id="auth-name"
                  className="form-control"
                  placeholder="Enter your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}

            {/* Login Identifier vs Signup Email */}
            {mode === 'login' ? (
              <div className="form-group">
                <label htmlFor="auth-login-identifier">Email or Mobile Number</label>
                <input
                  type="text"
                  id="auth-login-identifier"
                  className="form-control"
                  placeholder="name@domain.com or +919876543210"
                  value={emailOrPhone}
                  onChange={(e) => setEmailOrPhone(e.target.value)}
                  required
                />
              </div>
            ) : (
              <div className="form-group">
                <label htmlFor="auth-email">Email Address</label>
                <input
                  type="email"
                  id="auth-email"
                  className="form-control"
                  placeholder="name@domain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            )}

            {/* Password */}
            <div className="form-group">
              <label htmlFor="auth-password">Password</label>
              <input
                type="password"
                id="auth-password"
                className="form-control"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {/* Phone Number (Only visible during Signup) */}
            {mode === 'signup' && (
              <div className="form-group" id="group-signup-phone">
                <label htmlFor="auth-phone">Mobile Number</label>
                <input
                  type="tel"
                  id="auth-phone"
                  className="form-control"
                  placeholder="+919876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
            )}

            {/* Role Selector (Only visible during Signup) */}
            {mode === 'signup' && (
              <div className="form-group" id="group-signup-role">
                <label>Register As</label>
                <div className="role-selector-grid">
                  <div
                    className={`role-card-opt ${role === 'customer' ? 'selected' : ''}`}
                    onClick={() => setRole('customer')}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                      <circle cx="12" cy="7" r="4"></circle>
                    </svg>
                    <span>Customer</span>
                  </div>
                  <div
                    className={`role-card-opt ${role === 'shopkeeper' ? 'selected' : ''}`}
                    onClick={() => setRole('shopkeeper')}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                      <polyline points="9 22 9 12 15 12 15 22"></polyline>
                    </svg>
                    <span>Shopkeeper</span>
                  </div>
                  <div
                    className={`role-card-opt ${role === 'delivery' ? 'selected' : ''}`}
                    onClick={() => setRole('delivery')}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="1" y="3" width="15" height="13"></rect>
                      <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon>
                      <circle cx="5.5" cy="18.5" r="2.5"></circle>
                      <circle cx="18.5" cy="18.5" r="2.5"></circle>
                    </svg>
                    <span>Rider</span>
                  </div>
                </div>
              </div>
            )}

            {/* Rider Compliance Fields */}
            {mode === 'signup' && role === 'delivery' && (
              <div className="rider-compliance-fields" style={{ borderTop: '1px solid var(--bg-card-border)', paddingTop: '1.25rem', marginTop: '1.25rem' }}>
                <h4 style={{ marginBottom: '1rem', fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: '600' }}>Rider Compliance Documents</h4>

                <div className="form-group">
                  <label>Driving License Number</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. DL-142010001234"
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Driving License Photo URL</label>
                  <input
                    type="url"
                    className="form-control"
                    placeholder="https://image-host.com/license.jpg"
                    value={licensePhoto}
                    onChange={(e) => setLicensePhoto(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Vehicle Type</label>
                  <select
                    className="form-control"
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    required
                    style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--bg-card-border)' }}
                  >
                    <option value="bicycle">Bicycle</option>
                    <option value="scooter">Scooter</option>
                    <option value="motorcycle">Motorcycle</option>
                    <option value="auto">Auto</option>
                    <option value="car">Car</option>
                  </select>
                </div>

                {vehicleType !== 'bicycle' && (
                  <>
                    <div className="form-group">
                      <label>RC (Registration Certificate) Number</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="e.g. DL-3C-AB-1234"
                        value={rcNumber}
                        onChange={(e) => setRcNumber(e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>RC Photo URL</label>
                      <input
                        type="url"
                        className="form-control"
                        placeholder="https://image-host.com/rc.jpg"
                        value={rcPhoto}
                        onChange={(e) => setRcPhoto(e.target.value)}
                        required
                      />
                    </div>
                  </>
                )}

                <div className="form-group">
                  <label>Vehicle Plate Number</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder={vehicleType === 'bicycle' ? "N/A or Frame Number" : "e.g. DL 3C AB 1234"}
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Vehicle Photo URL</label>
                  <input
                    type="url"
                    className="form-control"
                    placeholder="https://image-host.com/vehicle.jpg"
                    value={vehiclePhoto}
                    onChange={(e) => setVehiclePhoto(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}

            <button type="submit" id="btn-auth-submit" className="btn btn-primary btn-full mt-4" style={{ height: '48px' }}>
              {mode === 'login' ? 'Sign In' : 'Complete Registration'}
            </button>
          </form>

          <p id="auth-helper-text" className="auth-helper-text" style={{ marginTop: '1.5rem', fontSize: '0.8rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            {mode === 'login' ?
              <></>
              : (
                <>Become a QuickShopp member today and get instant deliveries.</>
              )}
          </p>
        </>

      </div>
    </section>
  );
}

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import { authAPI, loginUser } from './services/api';

jest.mock('./services/api', () => ({
  loginUser: jest.fn(),
  authAPI: { register: jest.fn(), verifyEmail: jest.fn() }
}));

function Session() {
  const { user, logout } = useAuth();
  return <button onClick={logout}>{user?.role || 'Guest'}</button>;
}

function page(component) {
  return <MemoryRouter future={{v7_startTransition:true, v7_relativeSplatPath:true}}>
    <AuthProvider>{component}<Session /></AuthProvider>
  </MemoryRouter>;
}

const profile = { id: 'test', name: 'Test User', role: 'ROLE_PATIENT', email: 'test@example.invalid' };
const reply = { data: { ...profile, token: 'fixture-token' } };
const fill = (label,value) => fireEvent.change(screen.getByPlaceholderText(label),{target:{value}});

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
});

test('login stores the token separately, survives a reload and logs out cleanly', async () => {
  loginUser.mockResolvedValue(reply);
  const view = render(page(<Login />));
  fill('Enter your email', profile.email);
  fill('Enter your password','example-only');
  fireEvent.click(screen.getByRole('button', {name:/Sign In/i}));
  await screen.findByRole('button',{name:'ROLE_PATIENT'});
  expect(localStorage.getItem('token')).toEqual(reply.data.token);
  expect(JSON.parse(localStorage.getItem('user'))).toEqual(profile);
  view.unmount();
  render(page(null));
  fireEvent.click(await screen.findByRole('button',{name:'ROLE_PATIENT'}));
  expect(localStorage.getItem('token')).toBeNull();
  expect(localStorage.getItem('user')).toBeNull();
});

test('registration needs a verified email before signing in', async () => {
  authAPI.register.mockResolvedValue({data:{message:'Check your email'}});
  authAPI.verifyEmail.mockResolvedValue(reply);
  render(page(<Register />));
  fill('John Doe',profile.name);
  fill('you@example.com',profile.email);
  fill('Min. 6 characters','example-only');
  fireEvent.click(screen.getByRole('button',{name:/Create Account/}));
  fireEvent.change(await screen.findByLabelText('Verification code'),{target:{value:'123456'}});
  expect(localStorage.getItem('token')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:/Verify email/}));
  await waitFor(()=>expect(localStorage.getItem('token')).toBe(reply.data.token));
  expect(authAPI.verifyEmail).toHaveBeenCalledWith(profile.email,'123456');
});

test('an old invalid token does not restore a signed-in account', () => {
  localStorage.setItem('token','undefined');
  localStorage.setItem('user',JSON.stringify(profile));
  render(page(null));
  expect(screen.getByRole('button',{name:'Guest'})).toBeTruthy();
});

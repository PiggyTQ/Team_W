import assert from 'node:assert/strict';
import {AUTH_POLICY} from '../../src/auth-contract.js';

export async function registerAndSignIn(request, origin, {email, password}) {
  const session = await request.get(origin + '/api/auth/session');
  assert.equal(session.status(), 200);
  const {csrfToken} = await session.json();
  const headers = {Origin:origin, 'X-CSRF-Token':csrfToken};
  const registration = await request.post(origin + '/api/auth/register', {
    headers, data:{email, password, agree:true, termsVersion:AUTH_POLICY.termsVersion},
  });
  assert.equal(registration.status(), 201, await registration.text());
  const login = await request.post(origin + '/api/auth/login', {headers, data:{email, password}});
  assert.equal(login.status(), 200, await login.text());
  return login.json();
}

export async function signInAfterRegistration(page, password) {
  const login = page.locator('.auth-page[data-mode="login"]');
  await login.locator('#auth-password').fill(password);
  await login.locator('.auth-submit').click();
}

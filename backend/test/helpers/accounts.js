import { User } from '../../src/models/User.js';
import { signAccessToken } from '../../src/services/auth.service.js';
import { createApiClient } from './api.js';

let counter = 0;
function uniqueEmail(prefix = 'user') {
  counter += 1;
  return `${prefix}-${Date.now()}-${counter}@test.moncelebra.local`;
}

/**
 * Cree un vrai compte "user" via l'API publique /auth/signup et renvoie
 * un client authentifie ainsi que le compte.
 */
export async function createUserClient(baseUrl, overrides = {}) {
  const api = createApiClient(baseUrl);
  const email = overrides.email || uniqueEmail('user');
  const password = overrides.password || 'Str0ng!Pass';
  const res = await api.post('/auth/signup', {
    firstName: overrides.firstName || 'Visiteur',
    lastName: overrides.lastName || 'Test',
    email,
    password,
    phone: overrides.phone || '770000000',
  });
  if (res.status !== 201) {
    throw new Error(`signup a echoue (${res.status}) : ${JSON.stringify(res.body)}`);
  }
  // La creation d'evenement exige un email verifie : par defaut, les tests
  // fonctionnels marquent le compte comme verifie. Les tests dedies au flux
  // email passent { emailVerified: false } pour conserver le compte non verifie.
  const emailVerified = overrides.emailVerified !== false;
  if (emailVerified) {
    await User.updateOne(
      { _id: res.body.data.user._id },
      { $set: { emailVerified: true } },
    );
  }
  api.setToken(res.body.data.accessToken);
  return { api, user: { ...res.body.data.user, emailVerified }, password, email };
}

/**
 * Cree directement un ancien compte anonyme (isGuest) pour verifier que les
 * routes protegees le refusent. Aucune route publique ne cree plus ce type de
 * compte : ce helper ne sert qu'a la compatibilite et aux tests de migration.
 */
export async function createLegacyGuestClient(baseUrl, overrides = {}) {
  const email = overrides.email || uniqueEmail('legacy-guest');
  const password = overrides.password || 'Str0ng!Pass';
  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    firstName: overrides.firstName || 'Invite',
    lastName: overrides.lastName || 'Anonyme',
    email,
    passwordHash,
    isGuest: true,
    emailVerified: false,
  });

  const api = createApiClient(baseUrl);
  api.setToken(signAccessToken(user));
  return { api, user, password, email };
}

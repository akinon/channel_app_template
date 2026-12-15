import { useSession } from '@tanstack/react-start/server';

type SessionData = {
  omnitronToken: string;
};

export function useAppSession() {
  if (!process.env.SESSION_SECRET) {
    throw new Error('SESSION_SECRET environment variable is not set.');
  }

  return useSession<SessionData>({
    // Session configuration
    name: 'app-session',
    password: process.env.SESSION_SECRET,
    // Optional: customize cookie settings
    cookie: {
      secure: true,
      sameSite: 'none',
      httpOnly: true,
    },
  });
}

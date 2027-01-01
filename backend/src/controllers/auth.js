const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const prisma = require('../config/db');
const { USER_SELECT } = require('../middleware/auth');

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const registerSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  username: z.string().min(3).max(30),
  password: z.string().min(6),
});

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string(),
});

const signToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

/** Cookie options shared by register, login and logout so they cannot drift. */
const sessionCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    // The web client (vercel.app) and API (onrender.com) are different sites.
    // Cross-site cookies are only sent with SameSite=None and Secure.
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  };
};

/** Set the session cookie. Shared by register and login so the options cannot drift. */
const startSession = (res, userId) => {
  res.cookie('token', signToken(userId), {
    ...sessionCookieOptions(),
    maxAge: SESSION_TTL_MS,
  });
};

const checkUsername = async (req, res) => {
  const username = String(req.query.username || '').trim();
  if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
    return res.json({ available: false, valid: false });
  }
  const existing = await prisma.user.findFirst({
    where: { username, isDeleted: false },
    select: { id: true },
  });
  res.json({ available: !existing, valid: true });
};

const register = async (req, res) => {
  try {
    const { email, username, password } = registerSchema.parse(req.body);
    const normalizedEmail = email.toLowerCase().trim();

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: normalizedEmail }, { username }] },
    });
    if (existing) {
      return res.status(400).json({
        error: existing.email === normalizedEmail ? 'Email already registered' : 'Username already taken',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        username,
        password: hashedPassword,
        isEmailVerified: true,
        isOnline: true,
      },
      select: USER_SELECT,
    });

    startSession(res, user.id);
    res.status(201).json({
      message: 'User registered successfully.',
      user,
    });
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: err.errors[0].message });
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const normalizedEmail = email.toLowerCase().trim();

    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    await prisma.user.update({ where: { id: user.id }, data: { isOnline: true } });

    const { password: _, ...userWithoutPassword } = user;
    startSession(res, user.id);
    res.json({ message: 'Login successful', user: userWithoutPassword });
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: err.errors[0].message });
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
};

const logout = async (req, res) => {
  try {
    const token = req.cookies?.token;
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        await prisma.user.update({
          where: { id: decoded.userId },
          data: { isOnline: false, lastSeen: new Date() },
        });
      } catch { /* invalid token — still logout */ }
    }
    res.clearCookie('token', sessionCookieOptions());
    res.json({ message: 'Logout successful' });
  } catch (err) {
    console.error('Logout error:', err);
    res.status(500).json({ error: 'Logout failed' });
  }
};

const me = async (req, res) => {
  res.json({ user: req.user });
};

module.exports = { register, login, logout, me, checkUsername };

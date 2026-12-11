// Safe fields to return to clients (never passwordHash).
export const publicUserSelect = {
  id: true,
  name: true,
  username: true,
  email: true,
  role: true,
  college: true,
  department: true,
  year: true,
  phone: true,
  avatarUrl: true,
  bio: true,
  skills: true,
  interests: true,
  achievements: true,
  githubUrl: true,
  linkedinUrl: true,
  portfolioUrl: true,
  openToCollaborate: true,
  hackathonReady: true,
  membershipStatus: true,
  isActive: true,
  createdAt: true,
};

// Public directory / profile fields (excludes private email & phone).
export const directoryUserSelect = {
  id: true,
  name: true,
  username: true,
  role: true,
  college: true,
  department: true,
  year: true,
  avatarUrl: true,
  bio: true,
  skills: true,
  interests: true,
  achievements: true,
  githubUrl: true,
  linkedinUrl: true,
  portfolioUrl: true,
  openToCollaborate: true,
  hackathonReady: true,
  createdAt: true,
};

export function pickPublic(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

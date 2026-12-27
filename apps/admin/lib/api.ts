
const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export type UserRole =
  | 'ADMIN_OWNER'
  | 'BRANCH_MANAGER'
  | 'STAFF';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  branchIds: string[];
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      result?.message || 'Something went wrong. Please try again.',
      response.status,
    );
  }

  return result as T;
}

export async function loginUser(
  email: string,
  password: string,
): Promise<AuthUser> {
  const response = await apiRequest<ApiResponse<{ user: AuthUser }>>(
    '/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    },
  );

  return response.data.user;
}

export async function getCurrentUser(): Promise<AuthUser> {
  const response = await apiRequest<ApiResponse<{ user: AuthUser }>>(
    '/auth/me',
  );

  return response.data.user;
}

export async function logoutUser(): Promise<void> {
  await apiRequest('/auth/logout', {
    method: 'POST',
  });
}

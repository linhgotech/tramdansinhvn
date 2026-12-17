import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { FastifyRequest } from 'fastify';
import { AppError } from '../../domain/errors.js';
import type { TramdsV3Repository } from '../../domain/repository.js';
import { timingSafeEqualStr } from '../crypto/phone-cipher.js';

export interface AuthenticatedActor {
  userId: string;
  email: string;
  role: 'root_admin' | 'local_admin';
  assignedProvinceCodes: string[];
}

export class RbacAuthGuard {
  private readonly authClient: SupabaseClient | null;

  constructor(
    private readonly repo: TramdsV3Repository,
    supabaseUrl: string,
    serviceRoleKey: string,
    private readonly adminBootstrapToken: string,
    private readonly isProduction: boolean,
  ) {
    this.authClient =
      supabaseUrl && serviceRoleKey
        ? createClient(supabaseUrl, serviceRoleKey, {
            auth: { persistSession: false, autoRefreshToken: false },
          })
        : null;
  }

  async requireAdmin(
    req: FastifyRequest,
    requiredRole: 'local_admin' | 'root_admin' = 'local_admin',
  ): Promise<AuthenticatedActor> {
    const authHeader = req.headers.authorization;
    const bootstrapHeader = req.headers['x-admin-api-key'] as string | undefined;

    if (
      bootstrapHeader &&
      this.adminBootstrapToken &&
      timingSafeEqualStr(bootstrapHeader.trim(), this.adminBootstrapToken)
    ) {
      return {
        userId: '00000000-0000-4000-8000-000000000099',
        email: 'root@tramdansinh.vn',
        role: 'root_admin',
        assignedProvinceCodes: ['*'],
      };
    }

    if (!this.isProduction && authHeader?.startsWith('Bearer demo-')) {
      const token = authHeader.slice(7).trim();
      if (token === 'demo-root-admin') {
        return {
          userId: '00000000-0000-4000-8000-000000000099',
          email: 'root@tramdansinh.vn',
          role: 'root_admin',
          assignedProvinceCodes: ['*'],
        };
      }
      if (token === 'demo-local-admin-ct') {
        if (requiredRole === 'root_admin') {
          throw new AppError(403, 'ROOT_ADMIN_REQUIRED', 'Chức năng này chỉ dành cho Root Admin.');
        }
        return {
          userId: '00000000-0000-4000-8000-000000000098',
          email: 'admin.cantho@tramdansinh.vn',
          role: 'local_admin',
          assignedProvinceCodes: ['CT'],
        };
      }
    }

    if (!authHeader?.startsWith('Bearer ') || !this.authClient) {
      throw new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập tài khoản Quản trị viên.');
    }

    const jwt = authHeader.slice(7).trim();
    const { data, error } = await this.authClient.auth.getUser(jwt);
    if (error || !data?.user) {
      throw new AppError(401, 'INVALID_TOKEN', 'Phiên đăng nhập hết hạn hoặc không hợp lệ.');
    }

    const profile = await this.repo.getAdminProfileByAuthId(data.user.id);
    if (
      !profile ||
      !profile.is_active ||
      (profile.role !== 'local_admin' && profile.role !== 'root_admin')
    ) {
      throw new AppError(403, 'ADMIN_ACCESS_DENIED', 'Tài khoản chưa được cấp quyền Quản trị.');
    }

    if (requiredRole === 'root_admin' && profile.role !== 'root_admin') {
      throw new AppError(403, 'ROOT_ADMIN_REQUIRED', 'Chức năng này chỉ dành cho Root Admin.');
    }

    return {
      userId: profile.id,
      email: profile.email,
      role: profile.role,
      assignedProvinceCodes:
        profile.role === 'root_admin' ? ['*'] : profile.assigned_province_codes,
    };
  }
}

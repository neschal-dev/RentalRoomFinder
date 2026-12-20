import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { AuthedRequest } from '../auth/types/authed-request.type.js';

// Lets only admins through. It runs after ClerkAuthGuard, which has put the user on the request.
// The role comes from OUR database row, never from anything the browser sends.
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const user = context.switchToHttp().getRequest<AuthedRequest>().currentUser;
    if (user?.role !== 'admin') {
      throw new ForbiddenException('Admins only');
    }
    return true;
  }
}

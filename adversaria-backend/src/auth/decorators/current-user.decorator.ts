import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface ActiveUser {
  id: number;
  email: string;
}

export const CurrentUser = createParamDecorator(
  (data: keyof ActiveUser | undefined, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest();
    const user: ActiveUser = request.user;

    return data ? user?.[data] : user;
  },
);

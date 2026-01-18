import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(private readonly jwt: JwtService, private readonly prisma: PrismaService) {}

  async register(input: { accountName: string; email: string; password: string; firstName?: string; lastName?: string }) {
    const passwordHash = await bcrypt.hash(input.password, 10);
    const account = await this.prisma.account.create({ data: { name: input.accountName } });
    const user = await this.prisma.user.create({
      data: { accountId: account.id, email: input.email, passwordHash, firstName: input.firstName ?? null, lastName: input.lastName ?? null },
    });
    const accessToken = await this.jwt.signAsync({ sub: user.id, accountId: user.accountId, role: 'OWNER' });
    return { accessToken, user };
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new UnauthorizedException('Invalid credentials');
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');
    const accessToken = await this.jwt.signAsync({ sub: user.id, accountId: user.accountId });
    return { accessToken, user };
  }
}



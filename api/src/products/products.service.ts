import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    accountId: string,
    opts: { q?: string; page?: number; pageSize?: number } = {},
  ) {
    const page = Math.max(1, opts.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, opts.pageSize ?? 20));
    const q = (opts.q ?? '').trim();

    const where = {
      accountId,
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' as const } },
              { sku: { contains: q, mode: 'insensitive' as const } },
              { variants: { some: { variantSku: { contains: q, mode: 'insensitive' as const } } } },
            ],
          }
        : {}),
    } as const;

    const [total, data] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        include: {
          variants: {
            include: {
              prices: {
                where: { effectiveTo: null },
                orderBy: { effectiveFrom: 'desc' },
                take: 1,
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return { data, total, page, pageSize };
  }

  get(id: string) {
    return this.prisma.product.findUnique({ where: { id } });
  }

  create(data: { accountId: string; sku: string; name: string; description?: string | null }) {
    return this.prisma.product.create({ data });
  }

  update(id: string, data: Partial<{ sku: string; name: string; description: string | null }>) {
    return this.prisma.product.update({ where: { id }, data });
  }

  remove(id: string) {
    return this.prisma.product.delete({ where: { id } });
  }
}



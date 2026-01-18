import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  salesSummary(storeId: string, from?: string, to?: string) {
    return this.prisma.$queryRawUnsafe(
      `
      select date_trunc('day', "completedAt") as day,
             sum("subtotal") as subtotal,
             sum("discountTotal") as discount,
             sum("taxTotal") as tax,
             sum("total") as total
      from "Sale"
      where "storeId" = $1
        and ("completedAt" is not null)
        and ($2::timestamptz is null or "completedAt" >= $2::timestamptz)
        and ($3::timestamptz is null or "completedAt" <= $3::timestamptz)
      group by 1
      order by 1 desc
      `,
      storeId,
      from ?? null,
      to ?? null,
    );
  }
}

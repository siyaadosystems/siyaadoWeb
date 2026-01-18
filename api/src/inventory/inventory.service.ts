import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  list(storeId: string) {
    return this.prisma.inventoryLevel.findMany({
      where: { storeId },
      include: { variant: { include: { product: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async adjustStock(input: { storeId: string; variantId: string; quantityDelta: number; reason?: string }) {
    return this.prisma.$transaction(async (tx) => {
      await tx.inventoryEvent.create({
        data: {
          storeId: input.storeId,
          variantId: input.variantId,
          eventType: 'ADJUST',
          quantityDelta: input.quantityDelta,
          notes: input.reason ?? null,
        },
      });

      return tx.inventoryLevel.upsert({
        where: { storeId_variantId: { storeId: input.storeId, variantId: input.variantId } },
        update: { onHand: { increment: input.quantityDelta } },
        create: { storeId: input.storeId, variantId: input.variantId, onHand: input.quantityDelta, reserved: 0, reorderPoint: 0, reorderQty: 0 },
      });
    });
  }
}

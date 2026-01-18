import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SalesService {
  constructor(private readonly prisma: PrismaService) {}

  async createSale(input: {
    storeId: string;
    cashierId?: string | null;
    customerId?: string | null;
    items: Array<{ variantId: string; quantity: number; unitPrice: number; lineDiscount?: number; taxAmount?: number }>;
    payments: Array<{ method: string; amount: number }>;
    saleType?: 'SALE' | 'RETURN' | 'EXCHANGE';
    currency?: string;
  }) {
    const saleType = input.saleType ?? 'SALE';
    const currency = input.currency ?? 'USD';

    const subtotal = input.items.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
    const discountTotal = input.items.reduce((s, it) => s + (it.lineDiscount ?? 0), 0);
    const taxTotal = input.items.reduce((s, it) => s + (it.taxAmount ?? 0), 0);
    const total = subtotal - discountTotal + taxTotal;

    return this.prisma.$transaction(async (tx) => {
      const sale = await tx.sale.create({
        data: {
          storeId: input.storeId,
          cashierId: input.cashierId ?? null,
          customerId: input.customerId ?? null,
          saleType,
          subtotal,
          discountTotal,
          taxTotal,
          total,
          currency,
          status: 'COMPLETED',
        },
      });

      for (const it of input.items) {
        await tx.saleItem.create({
          data: {
            saleId: sale.id,
            variantId: it.variantId,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            lineDiscount: it.lineDiscount ?? 0,
            taxAmount: it.taxAmount ?? 0,
            totalAmount: it.unitPrice * it.quantity - (it.lineDiscount ?? 0) + (it.taxAmount ?? 0),
          },
        });

        // Inventory event: SELL
        await tx.inventoryEvent.create({
          data: {
            storeId: input.storeId,
            variantId: it.variantId,
            eventType: saleType === 'RETURN' ? 'TRANSFER_IN' : 'SELL',
            quantityDelta: saleType === 'RETURN' ? it.quantity : -it.quantity,
          },
        });

        // Update inventory level
        await tx.inventoryLevel.upsert({
          where: { storeId_variantId: { storeId: input.storeId, variantId: it.variantId } },
          update: { onHand: { decrement: it.quantity } },
          create: { storeId: input.storeId, variantId: it.variantId, onHand: -it.quantity, reserved: 0, reorderPoint: 0, reorderQty: 0 },
        });
      }

      for (const p of input.payments) {
        await tx.payment.create({ data: { saleId: sale.id, method: p.method, amount: p.amount, status: 'CAPTURED' } });
      }

      return sale;
    });
  }
}



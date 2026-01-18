import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { SalesService } from './sales.service';

@Controller('sales')
@UseGuards(AuthGuard('jwt'))
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  @Post()
  create(@Body() body: {
    storeId: string;
    cashierId?: string | null;
    customerId?: string | null;
    items: Array<{ variantId: string; quantity: number; unitPrice: number; lineDiscount?: number; taxAmount?: number }>;
    payments: Array<{ method: string; amount: number }>;
    saleType?: 'SALE' | 'RETURN' | 'EXCHANGE';
    currency?: string;
  }) {
    return this.sales.createSale(body);
  }
}



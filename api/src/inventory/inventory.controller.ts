import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { InventoryService } from './inventory.service';

@Controller('inventory')
@UseGuards(AuthGuard('jwt'))
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get('levels')
  list(@Query('storeId') storeId: string) {
    return this.inventory.list(storeId);
  }

  @Post('adjust')
  adjust(@Body() body: { storeId: string; variantId: string; quantityDelta: number; reason?: string }) {
    return this.inventory.adjustStock(body);
  }
}

import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards, Req } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ProductsService } from './products.service';
import { Request } from 'express';

@Controller('products')
@UseGuards(AuthGuard('jwt'))
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(
    @Query('accountId') accountId: string,
    @Query('q') q: string,
    @Query('page') page: string,
    @Query('pageSize') pageSize: string,
    @Req() req: Request & { user?: any },
  ) {
    const acct = accountId || (req.user && (req.user as any).accountId);
    return this.products.list(acct as string, { q, page: Number(page), pageSize: Number(pageSize) });
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.products.get(id);
  }

  @Post()
  create(@Body() body: { accountId: string; sku: string; name: string; description?: string | null }) {
    return this.products.create(body);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: Partial<{ sku: string; name: string; description: string | null }>) {
    return this.products.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.products.remove(id);
  }
}



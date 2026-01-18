import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const account = await prisma.account.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: { id: '00000000-0000-0000-0000-000000000001', name: 'Demo Store' },
  });

  const store = await prisma.store.upsert({
    where: { id: '00000000-0000-0000-0000-000000000010' },
    update: {},
    create: { id: '00000000-0000-0000-0000-000000000010', accountId: account.id, code: 'MAIN', name: 'Main Store' },
  });

  const passwordHash = await bcrypt.hash('password123', 10);
  const owner = await prisma.user.upsert({
    where: { email: 'owner@demo.com' },
    update: {},
    create: {
      accountId: account.id,
      email: 'owner@demo.com',
      passwordHash,
      firstName: 'Demo',
      lastName: 'Owner',
    },
  });

  await prisma.storeMembership.upsert({
    where: { userId_storeId: { userId: owner.id, storeId: store.id } },
    update: {},
    create: { userId: owner.id, storeId: store.id, role: 'OWNER' },
  });

  const category = await prisma.category.upsert({
    where: { id: '00000000-0000-0000-0000-000000000020' },
    update: {},
    create: { id: '00000000-0000-0000-0000-000000000020', accountId: account.id, name: 'General' },
  });

  const product = await prisma.product.upsert({
    where: { sku: 'SKU-001' },
    update: {},
    create: {
      accountId: account.id,
      sku: 'SKU-001',
      name: 'Demo Product',
      description: 'Example product',
      categoryId: category.id,
    },
  });

  const variant = await prisma.productVariant.upsert({
    where: { variantSku: 'SKU-001-DEFAULT' },
    update: {},
    create: {
      productId: product.id,
      variantSku: 'SKU-001-DEFAULT',
      attributes: { size: 'One', color: 'Default' },
      barcode: '000000000001',
    },
  });

  const tier = await prisma.priceTier.upsert({
    where: { id: '00000000-0000-0000-0000-000000000030' },
    update: {},
    create: { id: '00000000-0000-0000-0000-000000000030', accountId: account.id, code: 'RETAIL', description: 'Retail Price' },
  });

  const now = new Date();
  await prisma.productPrice.upsert({
    where: { id: '00000000-0000-0000-0000-000000000031' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000031',
      variantId: variant.id,
      priceTierId: tier.id,
      price: 19.99,
      currency: 'USD',
      effectiveFrom: now,
    },
  });

  await prisma.inventoryLevel.upsert({
    where: { storeId_variantId: { storeId: store.id, variantId: variant.id } },
    update: { onHand: 100 },
    create: { storeId: store.id, variantId: variant.id, onHand: 100, reserved: 0, reorderPoint: 5, reorderQty: 20 },
  });

  console.log('Seed completed. Owner login: owner@demo.com / password123');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
}).finally(async () => {
  await prisma.$disconnect();
});



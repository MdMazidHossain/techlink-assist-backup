import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
const prisma = new PrismaClient();

async function main() {
  const tenantId = '06ed0d39-e8b4-43c0-9fd1-90c61cd09fc6'; // test tenant
  
  console.log('=== Checking Departments ===');
  const departments = await prisma.department.findMany({ where: { tenantId } });
  console.log(`Found ${departments.length} departments:`, departments.map(d => d.name));
  
  // Create departments if none exist
  if (departments.length === 0) {
    console.log('Creating demo departments...');
    const newDepts = ['IT', 'HR', 'Sales', 'Accounts'];
    const createdDepts: any[] = [];
    
    for (const name of newDepts) {
      const dept = await prisma.department.create({
        data: { tenantId, name },
      });
      createdDepts.push(dept);
      console.log(`✅ Created department: ${name}`);
    }
    
    // Update users to assign departments
    const users = await prisma.user.findMany({
      where: { tenantId, role: { not: 'SUPER_ADMIN' } },
    });
    
    console.log(`\n📊 Found ${users.length} users to assign departments`);
    
    for (let i = 0; i < users.length; i++) {
      const dept = createdDepts[i % createdDepts.length];
      await prisma.user.update({
        where: { id: users[i].id },
        data: { departmentId: dept.id },
      });
      console.log(`  ${users[i].email} → ${dept.name}`);
    }
  } else {
    console.log('Departments already exist');
    
    // Check if users have departments assigned
    const usersWithoutDept = await prisma.user.count({
      where: { tenantId, departmentId: null, role: { not: 'SUPER_ADMIN' } },
    });
    console.log(`\n⚠️ ${usersWithoutDept} users without department`);
    
    if (usersWithoutDept > 0) {
      const users = await prisma.user.findMany({
        where: { tenantId, departmentId: null, role: { not: 'SUPER_ADMIN' } },
      });
      const depts = await prisma.department.findMany({ where: { tenantId } });
      
      if (depts.length > 0) {
        for (let i = 0; i < users.length; i++) {
          await prisma.user.update({
            where: { id: users[i].id },
            data: { departmentId: depts[i % depts.length].id },
          });
        }
        console.log(`✅ Assigned departments to ${users.length} users`);
      }
    }
  }
  
  // Verify final counts
  console.log('\n=== FINAL VERIFICATION ===');
  const depts = await prisma.department.findMany({ where: { tenantId } });
  for (const d of depts) {
    const count = await prisma.user.count({ where: { tenantId, departmentId: d.id } });
    console.log(`  ${d.name}: ${count} users`);
  }
  
  // Role counts
  console.log('\n=== USERS BY ROLE ===');
  const roles = ['EMPLOYEE', 'TECHNICIAN', 'COMPANY_ADMIN'];
  for (const role of roles) {
    const count = await prisma.user.count({ where: { tenantId, role: role as any } });
    console.log(`  ${role}: ${count} users`);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());

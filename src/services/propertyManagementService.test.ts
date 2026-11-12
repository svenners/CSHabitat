import { describe, it, expect, beforeEach } from 'vitest';
import {
  fetchTenants,
  saveTenant,
  deleteTenant,
  fetchRepairTickets,
  saveRepairTicket,
  deleteRepairTicket,
  fetchRentPayments,
  saveRentPayment,
  deleteRentPayment,
  fetchLandlordActivities,
  saveLandlordActivity,
  deleteLandlordActivity,
  calculatePropertyManagementSummary,
} from './propertyManagementService';
import { Tenant, RepairTicket, RentPayment, LandlordActivity } from '../types/propertyManagement';

describe('propertyManagementService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('fetches initial sample tenants and filters by propertyId', async () => {
    const all = await fetchTenants();
    expect(all.length).toBeGreaterThan(0);

    const prop1Tenants = await fetchTenants('prop-1');
    expect(prop1Tenants.every((t) => t.propertyId === 'prop-1')).toBe(true);
  });

  it('saves and deletes a tenant', async () => {
    const newTenant: Tenant = {
      id: 'test-tenant-100',
      propertyId: 'prop-1',
      name: 'Maria Santos',
      email: 'maria@test.com',
      phone: '+351 900 000 000',
      nif: '123456789',
      status: 'active',
      leaseStart: '2026-01-01',
      leaseEnd: '2026-12-31',
      monthlyRent: 1200,
      depositAmount: 2400,
      createdAt: new Date().toISOString(),
    };

    await saveTenant(newTenant);
    const tenants = await fetchTenants();
    expect(tenants.some((t) => t.id === 'test-tenant-100')).toBe(true);

    await deleteTenant('test-tenant-100');
    const afterDelete = await fetchTenants();
    expect(afterDelete.some((t) => t.id === 'test-tenant-100')).toBe(false);
  });

  it('saves, updates, and deletes a repair ticket', async () => {
    const newTicket: RepairTicket = {
      id: 'repair-test-1',
      propertyId: 'prop-1',
      title: 'Broken window latch',
      description: 'Living room window cannot close firmly',
      category: 'structural',
      priority: 'medium',
      status: 'reported',
      reportedDate: '2026-11-12',
      isLandlordResponsibility: true,
      createdAt: new Date().toISOString(),
    };

    await saveRepairTicket(newTicket);
    let tickets = await fetchRepairTickets('prop-1');
    expect(tickets.some((t) => t.id === 'repair-test-1')).toBe(true);

    // Update
    newTicket.status = 'completed';
    newTicket.actualCost = 45;
    await saveRepairTicket(newTicket);

    tickets = await fetchRepairTickets('prop-1');
    const updated = tickets.find((t) => t.id === 'repair-test-1');
    expect(updated?.status).toBe('completed');
    expect(updated?.actualCost).toBe(45);

    await deleteRepairTicket('repair-test-1');
    const afterDelete = await fetchRepairTickets('prop-1');
    expect(afterDelete.some((t) => t.id === 'repair-test-1')).toBe(false);
  });

  it('manages rent payments and calculates summary metrics', () => {
    const tenants: Tenant[] = [
      {
        id: 't-1',
        propertyId: 'p-1',
        name: 'John Doe',
        email: 'john@doe.com',
        phone: '123',
        nif: '123456789',
        status: 'active',
        leaseStart: '2026-01-01',
        leaseEnd: '2026-12-31',
        monthlyRent: 1500,
        depositAmount: 3000,
        createdAt: '2026-01-01',
      },
      {
        id: 't-2',
        propertyId: 'p-1',
        name: 'Jane Smith',
        email: 'jane@smith.com',
        phone: '456',
        nif: '987654321',
        status: 'past',
        leaseStart: '2025-01-01',
        leaseEnd: '2025-12-31',
        monthlyRent: 1000,
        depositAmount: 2000,
        createdAt: '2025-01-01',
      },
    ];

    const payments: RentPayment[] = [
      {
        id: 'r-1',
        propertyId: 'p-1',
        tenantId: 't-1',
        tenantName: 'John Doe',
        period: '2026-11',
        dueDate: '2026-11-08',
        amount: 1500,
        status: 'paid',
        paidAmount: 1500,
        createdAt: '2026-11-01',
      },
      {
        id: 'r-2',
        propertyId: 'p-1',
        tenantId: 't-2',
        tenantName: 'Jane Smith',
        period: '2026-11',
        dueDate: '2026-11-08',
        amount: 500,
        status: 'overdue',
        createdAt: '2026-11-01',
      },
    ];

    const repairs: RepairTicket[] = [
      {
        id: 'rep-1',
        propertyId: 'p-1',
        title: 'Gas leak',
        description: 'Smell of gas in kitchen',
        category: 'hvac',
        priority: 'emergency',
        status: 'reported',
        reportedDate: '2026-11-12',
        isLandlordResponsibility: true,
        createdAt: '2026-11-12',
      },
      {
        id: 'rep-2',
        propertyId: 'p-1',
        title: 'Painting touch-up',
        description: 'Hallway wall scuff',
        category: 'other',
        priority: 'low',
        status: 'completed',
        reportedDate: '2026-11-01',
        isLandlordResponsibility: true,
        createdAt: '2026-11-01',
      },
    ];

    const activities: LandlordActivity[] = [
      {
        id: 'act-1',
        propertyId: 'p-1',
        title: 'Boiler Check',
        titlePt: 'Vistoria Caldeira',
        type: 'inspection',
        dueDate: '2026-11-20',
        completed: false,
        createdAt: '2026-11-01',
      },
    ];

    const summary = calculatePropertyManagementSummary(tenants, payments, repairs, activities);

    expect(summary.totalUnits).toBe(2);
    expect(summary.occupiedUnits).toBe(1);
    expect(summary.occupancyRate).toBe(50);
    expect(summary.totalMonthlyRentRoll).toBe(1500);
    expect(summary.collectedRentThisMonth).toBe(1500);
    expect(summary.overdueRentThisMonth).toBe(500);
    expect(summary.openRepairsCount).toBe(1);
    expect(summary.emergencyRepairsCount).toBe(1);
    expect(summary.upcomingActivitiesCount).toBe(1);
  });
});

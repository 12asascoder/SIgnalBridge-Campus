/**
 * Truth-in-Job Engine Service
 * In-hand calculator, alumni progress map, day-in-the-life
 */

import { getPool } from '../config/database.js';
import { getFirestore } from '../config/firebase.js';

export interface SalaryStructure {
  id: string;
  jobPostingId: string;
  baseSalary: number;
  variablePay?: number;
  stockOptions?: number;
  vestingSchedule?: {
    cliffMonths: number;
    vestingPeriodMonths: number;
    vestingFrequency: 'monthly' | 'quarterly' | 'annually';
  };
  taxBracket?: number;
  deductions?: {
    pf?: number;
    healthInsurance?: number;
    other?: number;
  };
  benefits?: string[];
  createdAt: Date;
}

export interface InHandCalculation {
  grossSalary: number;
  deductions: number;
  taxableIncome: number;
  tax: number;
  netSalary: number;
  monthlyInHand: number;
  annualInHand: number;
  stockValue?: number;
  totalCompensation: number;
}

/**
 * Calculate in-hand salary
 */
export async function calculateInHandSalary(
  salaryStructureId: string
): Promise<InHandCalculation> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM salary_structures WHERE id = $1
    `, [salaryStructureId]);

    if (result.rows.length === 0) {
      throw new Error('Salary structure not found');
    }

    const structure = result.rows[0];
    const baseSalary = parseFloat(structure.base_salary) || 0;
    const variablePay = parseFloat(structure.variable_pay) || 0;
    const grossSalary = baseSalary + variablePay;

    // Calculate deductions
    const deductions = structure.deductions || {};
    const pf = deductions.pf || (baseSalary * 0.12); // 12% PF
    const healthInsurance = deductions.healthInsurance || 0;
    const otherDeductions = deductions.other || 0;
    const totalDeductions = pf + healthInsurance + otherDeductions;

    // Calculate tax (simplified)
    const taxableIncome = grossSalary - totalDeductions;
    const taxBracket = parseFloat(structure.tax_bracket) || 0.3; // Default 30%
    const tax = taxableIncome * taxBracket;

    // Net salary
    const netSalary = taxableIncome - tax;
    const monthlyInHand = netSalary / 12;
    const annualInHand = netSalary;

    // Stock value (if applicable)
    const stockOptions = parseFloat(structure.stock_options) || 0;
    const stockValue = stockOptions;

    // Total compensation
    const totalCompensation = annualInHand + stockValue;

    return {
      grossSalary,
      deductions: totalDeductions,
      taxableIncome,
      tax,
      netSalary,
      monthlyInHand,
      annualInHand,
      stockValue,
      totalCompensation,
    };
  } catch (error) {
    console.error('Failed to calculate in-hand salary:', error);
    throw error;
  }
}

/**
 * Create or update salary structure
 */
export async function upsertSalaryStructure(
  structure: Omit<SalaryStructure, 'id' | 'createdAt'>
): Promise<SalaryStructure> {
  try {
    const pool = getPool();
    const structureId = `salary_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const result = await pool.query(`
      INSERT INTO salary_structures (
        id, job_posting_id, base_salary, variable_pay, stock_options,
        vesting_schedule, tax_bracket, deductions, benefits, created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET
        base_salary = $3,
        variable_pay = $4,
        stock_options = $5,
        vesting_schedule = $6,
        tax_bracket = $7,
        deductions = $8,
        benefits = $9
      RETURNING *
    `, [
      structureId,
      structure.jobPostingId,
      structure.baseSalary,
      structure.variablePay || null,
      structure.stockOptions || null,
      structure.vestingSchedule ? JSON.stringify(structure.vestingSchedule) : null,
      structure.taxBracket || null,
      structure.deductions ? JSON.stringify(structure.deductions) : null,
      structure.benefits ? JSON.stringify(structure.benefits) : null,
    ]);

    return mapSalaryStructureRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to upsert salary structure:', error);
    throw error;
  }
}

/**
 * Get alumni progress map for a company-university pair
 */
export async function getAlumniProgressMap(
  companyId: string,
  universityId: string
): Promise<{
  totalAlumni: number;
  currentRoles: Record<string, number>;
  averageYearsAtCompany: number;
  promotionRate: number;
  careerPaths: Array<{
    joinedAs: string;
    currentRole: string;
    yearsAtCompany: number;
    promotionCount: number;
  }>;
}> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM alumni_progress
      WHERE company_id = $1 AND university_id = $2
      ORDER BY years_at_company DESC
    `, [companyId, universityId]);

    const alumni = result.rows;
    const totalAlumni = alumni.length;

    // Calculate current roles distribution
    const currentRoles: Record<string, number> = {};
    let totalYears = 0;
    let totalPromotions = 0;

    alumni.forEach((alum: any) => {
      const role = alum.current_role || 'Unknown';
      currentRoles[role] = (currentRoles[role] || 0) + 1;
      totalYears += alum.years_at_company || 0;
      totalPromotions += alum.promotion_count || 0;
    });

    const averageYearsAtCompany = totalAlumni > 0 ? totalYears / totalAlumni : 0;
    const promotionRate = totalAlumni > 0 ? totalPromotions / totalAlumni : 0;

    const careerPaths = alumni.map((alum: any) => ({
      joinedAs: alum.joined_as,
      currentRole: alum.current_role,
      yearsAtCompany: alum.years_at_company,
      promotionCount: alum.promotion_count,
    }));

    return {
      totalAlumni,
      currentRoles,
      averageYearsAtCompany,
      promotionRate,
      careerPaths,
    };
  } catch (error) {
    console.error('Failed to get alumni progress map:', error);
    return {
      totalAlumni: 0,
      currentRoles: {},
      averageYearsAtCompany: 0,
      promotionRate: 0,
      careerPaths: [],
    };
  }
}

/**
 * Create or update role day-in-the-life
 */
export async function upsertRoleDayInLife(
  dayInLife: {
    jobPostingId: string;
    videoUrl?: string;
    sandboxTasks?: any[];
    techStack?: string[];
    toolsUsed?: string[];
    typicalDayDescription?: string;
  }
): Promise<any> {
  try {
    const pool = getPool();
    const id = `day_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const result = await pool.query(`
      INSERT INTO role_day_in_life (
        id, job_posting_id, video_url, sandbox_tasks, tech_stack, tools_used, typical_day_description, created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
      ON CONFLICT (job_posting_id) DO UPDATE SET
        video_url = $3,
        sandbox_tasks = $4,
        tech_stack = $5,
        tools_used = $6,
        typical_day_description = $7
      RETURNING *
    `, [
      id,
      dayInLife.jobPostingId,
      dayInLife.videoUrl || null,
      dayInLife.sandboxTasks ? JSON.stringify(dayInLife.sandboxTasks) : null,
      dayInLife.techStack || null,
      dayInLife.toolsUsed || null,
      dayInLife.typicalDayDescription || null,
    ]);

    return {
      id: result.rows[0].id,
      jobPostingId: result.rows[0].job_posting_id,
      videoUrl: result.rows[0].video_url,
      sandboxTasks: result.rows[0].sandbox_tasks
        ? (typeof result.rows[0].sandbox_tasks === 'string'
            ? JSON.parse(result.rows[0].sandbox_tasks)
            : result.rows[0].sandbox_tasks)
        : [],
      techStack: result.rows[0].tech_stack || [],
      toolsUsed: result.rows[0].tools_used || [],
      typicalDayDescription: result.rows[0].typical_day_description,
      createdAt: result.rows[0].created_at,
    };
  } catch (error) {
    console.error('Failed to upsert role day-in-life:', error);
    throw error;
  }
}

/**
 * Get role day-in-the-life for a job posting
 */
export async function getRoleDayInLife(jobPostingId: string): Promise<any> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM role_day_in_life WHERE job_posting_id = $1
    `, [jobPostingId]);

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return {
      id: row.id,
      jobPostingId: row.job_posting_id,
      videoUrl: row.video_url,
      sandboxTasks: row.sandbox_tasks
        ? (typeof row.sandbox_tasks === 'string' ? JSON.parse(row.sandbox_tasks) : row.sandbox_tasks)
        : [],
      techStack: row.tech_stack || [],
      toolsUsed: row.tools_used || [],
      typicalDayDescription: row.typical_day_description,
      createdAt: row.created_at,
    };
  } catch (error) {
    console.error('Failed to get role day-in-life:', error);
    return null;
  }
}

function mapSalaryStructureRow(row: any): SalaryStructure {
  return {
    id: row.id,
    jobPostingId: row.job_posting_id,
    baseSalary: parseFloat(row.base_salary),
    variablePay: row.variable_pay ? parseFloat(row.variable_pay) : undefined,
    stockOptions: row.stock_options ? parseFloat(row.stock_options) : undefined,
    vestingSchedule: row.vesting_schedule
      ? (typeof row.vesting_schedule === 'string'
          ? JSON.parse(row.vesting_schedule)
          : row.vesting_schedule)
      : undefined,
    taxBracket: row.tax_bracket ? parseFloat(row.tax_bracket) : undefined,
    deductions: row.deductions
      ? (typeof row.deductions === 'string' ? JSON.parse(row.deductions) : row.deductions)
      : undefined,
    benefits: row.benefits
      ? (typeof row.benefits === 'string' ? JSON.parse(row.benefits) : row.benefits)
      : undefined,
    createdAt: row.created_at,
  };
}


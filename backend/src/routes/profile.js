import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { authenticate,allowRoles } from '../middleware/auth.js';
const router=Router();
const schema=z.object({phone:z.string().trim().min(7).max(20).optional(),headline:z.string().trim().max(180).optional(),location:z.string().trim().max(160).optional(),education:z.array(z.object({institution:z.string().max(180),degree:z.string().max(120),year:z.number().int().min(1950).max(2100)})).max(15).default([]),skills:z.array(z.string().trim().min(1).max(60)).max(50).default([]),yearsExperience:z.number().min(0).max(60).default(0),portfolioUrl:z.string().url().optional().or(z.literal(''))});
router.get('/candidate',authenticate,allowRoles('candidate'),async(req,res,next)=>{try{const {rows}=await query('SELECT * FROM candidate_profiles WHERE user_id=$1',[req.user.id]);res.json({profile:rows[0]||null});}catch(e){next(e);}});
router.put('/candidate',authenticate,allowRoles('candidate'),async(req,res,next)=>{try{const d=schema.parse(req.body);const {rows}=await query(`INSERT INTO candidate_profiles(user_id,phone,headline,location,education,skills,years_experience,portfolio_url) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(user_id) DO UPDATE SET phone=EXCLUDED.phone,headline=EXCLUDED.headline,location=EXCLUDED.location,education=EXCLUDED.education,skills=EXCLUDED.skills,years_experience=EXCLUDED.years_experience,portfolio_url=EXCLUDED.portfolio_url,updated_at=NOW() RETURNING *`,[req.user.id,d.phone||null,d.headline||null,d.location||null,JSON.stringify(d.education),d.skills,d.yearsExperience,d.portfolioUrl||null]);res.json({profile:rows[0]});}catch(e){next(e);}});
export default router;

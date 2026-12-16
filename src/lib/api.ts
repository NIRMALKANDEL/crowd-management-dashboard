import axios from 'axios';
import { DEMO } from './config';
import { http } from './http';
import { mockApi } from './mock';
import { parseDemographics, parseOccupancy, parseToken } from './parse';
import type { Api, EntriesPage, Site } from './types';

const realApi: Api = {
  async login(email, password) {
    try {
      const res = await http.post('/api/auth/login', { email, password });
      const token = parseToken(res.data);
      if (!token) throw new Error('Login succeeded but no token was returned.');
      return token;
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        throw new Error('Invalid email or password.');
      }
      throw err;
    }
  },
  async sites() {
    const res = await http.get<Site[] | { sites: Site[] }>('/api/sites');
    return Array.isArray(res.data) ? res.data : res.data.sites ?? [];
  },
  async footfall(siteId, range) {
    const res = await http.post<{ footfall: number }>('/api/analytics/footfall', { siteId, ...range });
    return Number(res.data.footfall) || 0;
  },
  async dwell(siteId, range) {
    const res = await http.post<{ avgDwellMinutes: number; dwellRecords: number }>('/api/analytics/dwell', {
      siteId,
      ...range,
    });
    return { avgDwellMinutes: Number(res.data.avgDwellMinutes) || 0, dwellRecords: Number(res.data.dwellRecords) || 0 };
  },
  async occupancy(siteId, range) {
    const res = await http.post('/api/analytics/occupancy', { siteId, ...range });
    return parseOccupancy(res.data);
  },
  async demographics(siteId, range) {
    const res = await http.post('/api/analytics/demographics', { siteId, ...range });
    return parseDemographics(res.data);
  },
  async entries(siteId, range, pageNumber, pageSize) {
    const res = await http.post<EntriesPage>('/api/analytics/entry-exit', { siteId, ...range, pageNumber, pageSize });
    const d = res.data;
    return {
      siteId: d.siteId ?? siteId,
      totalRecords: Number(d.totalRecords) || 0,
      totalPages: Math.max(1, Number(d.totalPages) || 1),
      pageNumber: Number(d.pageNumber) || pageNumber,
      pageSize: Number(d.pageSize) || pageSize,
      records: Array.isArray(d.records) ? d.records : [],
    };
  },
};

export const api: Api = DEMO ? mockApi : realApi;

import { apiRequest } from '../api';
import toast from 'react-hot-toast';

export interface Service {
    id: number;
    name: string;
    code: string;
    description: string;
    iconUrl?: string;
    category: ServiceCategory;
    isActive: boolean;
    isDeleted: boolean;
    createdAt: string;
    updatedAt: string;
    _count?: {
        ispServices: number;
    };
}

export interface ISPService {
    id: number;
    ispId: number;
    serviceId: number;
    isActive: boolean;
    isEnabled: boolean;
    isDeleted: boolean;
    baseUrl?: string;
    apiVersion: string;
    config?: any;
    createdAt: string;
    updatedAt: string;
    service: Service;
    credentials: ServiceCredential[];
    credentialCount: number;
}

export interface ServiceCredential {
    id: number;
    credentialType: CredentialType;
    key: string;
    value: string;
    label?: string;
    isEncrypted: boolean;
    description?: string;
    isActive: boolean;
    isDeleted: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface ServiceStatus {
    code: string;
    serviceName?: string;
    enabled: boolean;
    configured: boolean;
    baseUrl?: string;
    isActive?: boolean;
    isEnabled?: boolean;
    hasCredentials?: boolean;
    hasValidCredentials?: boolean;
    message?: string;
    error?: string;
}

export interface ServiceTestResult {
    connected: boolean;
    message: string;
    timestamp: string;
    data?: any;
}

export interface BulkOperationResult {
    serviceCode: string;
    status: 'success' | 'error';
    message: string;
    connected?: boolean;
}

export interface ServiceAnalytics {
    totalServices: number;
    activeServices: number;
    configuredServices: number;
    servicesByCategory: Array<{ category: string; _count: { id: number } }>;
    recentActivities: Array<{
        id: number;
        serviceName: string;
        serviceCode: string;
        status: string;
        lastUpdated: string;
        isConfigured: boolean;
    }>;
    analytics: {
        configurationRate: number;
        activationRate: number;
    };
}

export interface TestAllResult {
    serviceCode: string;
    serviceName: string;
    connected: boolean;
    message: string;
    timestamp: string;
}

export type ServiceCategory =
    | 'BILLING'
    | 'AUTHENTICATION'
    | 'PAYMENT'
    | 'STREAMING'
    | 'NETWORK'
    | 'VOIP'
    | 'SECURITY'
    | 'COMMUNICATION'
    | 'ACS'
    | 'OTHER';

export type CredentialType =
    | 'api_key'
    | 'username_password'
    | 'app_key_secret'
    | 'oauth2'
    | 'token'
    | 'ssh_key';

// API Service - COMPLETE WITH ALL ENDPOINTS
export const ServicesAPI = {
    // ==================== SERVICE CATALOG ====================
    async getServicesCatalog(filters?: { category?: ServiceCategory; search?: string }) {
        const params = new URLSearchParams();
        if (filters?.category) params.append('category', filters.category);
        if (filters?.search) params.append('search', filters.search);

        const query = params.toString() ? `?${params.toString()}` : '';
        return apiRequest<{ success: boolean; data: Service[] }>(`/services/catalog${query}`);
    },

    async getServiceByCode(code: string) {
        return apiRequest<{ success: boolean; data: Service }>(`/services/catalog/${code}`);
    },

    // ==================== ISP SERVICE MANAGEMENT ====================
    async getISPServices(includeInactive = false) {
        const query = includeInactive ? '?includeInactive=true' : '';
        return apiRequest<{ success: boolean; data: ISPService[] }>(`/services/isp${query}`);
    },

    async configureService(data: {
        serviceCode: string;
        baseUrl?: string;
        apiVersion?: string;
        config?: any;
        isActive?: boolean;
    }) {
        return apiRequest<{ success: boolean; data: ISPService; message: string }>('/services/isp/configure', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    },

    async setServiceCredentials(serviceCode: string, credentials: any[]) {
        return apiRequest<{ success: boolean; message: string }>(
            `/services/isp/${serviceCode}/credentials`,
            {
                method: 'POST',
                body: JSON.stringify({ credentials }),
            }
        );
    },

    async testServiceConnection(serviceCode: string) {
        return apiRequest<{ success: boolean; connected: boolean; message: string; timestamp?: string }>(
            `/services/isp/${serviceCode}/test`
        );
    },

    async getServiceStatus(serviceCode: string) {
        return apiRequest<{ success: boolean; data: ServiceStatus }>(
            `/services/isp/status/${serviceCode}`
        );
    },

    async getAllServiceStatuses() {
        return apiRequest<{ success: boolean; data: ServiceStatus[] }>('/services/isp/status');
    },

    async toggleServiceActivation(serviceCode: string, isActive: boolean) {
        return apiRequest<{ success: boolean; data: ISPService; message: string }>(
            `/services/isp/${serviceCode}/activation`,
            {
                method: 'PATCH',
                body: JSON.stringify({ isActive }),
            }
        );
    },

    // ==================== PROVISIONING & BULK OPERATIONS ====================
    async provisionDefaultServices() {
        return apiRequest<{ success: boolean; message: string; data: any }>('/services/provision/default', {
            method: 'POST'
        });
    },

    async enableAllServices() {
        return apiRequest<{ success: boolean; message: string }>('/services/enable-all', {
            method: 'POST'
        });
    },

    async disableAllServices() {
        return apiRequest<{ success: boolean; message: string }>('/services/disable-all', {
            method: 'POST'
        });
    },

    async testAllServices() {
        return apiRequest<{
            success: boolean;
            data: TestAllResult[];
            summary: {
                total: number;
                connected: number;
                failed: number;
                successRate: number;
            }
        }>('/services/test-all', {
            method: 'POST'
        });
    },

    async bulkOperations(operation: string, serviceCodes: string[]) {
        return apiRequest<{
            success: boolean;
            data: BulkOperationResult[];
            summary: {
                total: number;
                success: number;
                failed: number;
            }
        }>('/services/bulk-operations', {
            method: 'POST',
            body: JSON.stringify({ operation, serviceCodes })
        });
    },

    async getServiceAnalytics() {
        return apiRequest<{ success: boolean; data: ServiceAnalytics }>('/services/analytics');
    },

    // ==================== SERVICE-SPECIFIC OPERATIONS ====================

    // NetTV Operations
    async getNetTVSubscribers(page = 1, perPage = 20, search?: string) {
        const params = new URLSearchParams({
            page: page.toString(),
            perPage: perPage.toString(),
        });
        if (search) params.append('search', search);

        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/subscribers?${params.toString()}`
        );
    },

    async getNetTVSubscriber(username: string) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/subscribers/${username}`
        );
    },

    async createNetTVSubscriber(subscriberData: any) {
        return apiRequest<{ success: boolean; data: any }>('/services/nettv/subscribers', {
            method: 'POST',
            body: JSON.stringify(subscriberData)
        });
    },

    async linkNetTVSubscriberCustomer(username: string, customerId: number) {
        return apiRequest<{ success: boolean; message: string }>(
            `/services/nettv/subscribers/${encodeURIComponent(username)}/link-customer`,
            { method: 'POST', body: JSON.stringify({ customerId }) }
        );
    },

    async updateNetTVSubscriber(username: string, subscriberData: any) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/subscribers/${encodeURIComponent(username)}`,
            { method: 'PATCH', body: JSON.stringify(subscriberData) }
        );
    },

    async deleteNetTVSubscriber(username: string) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/subscribers/${encodeURIComponent(username)}`,
            { method: 'DELETE' }
        );
    },

    async forceNetTVPassword(username: string, payload: any) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/subscribers/${encodeURIComponent(username)}/pwd`,
            { method: 'PATCH', body: JSON.stringify(payload) }
        );
    },

    async requestNetTVPasswordReset(payload: any) {
        return apiRequest<{ success: boolean; data: any }>('/services/nettv/subscribers/pwd/reset', {
            method: 'POST',
            body: JSON.stringify(payload)
        });
    },

    async resetNetTVPassword(payload: any) {
        return apiRequest<{ success: boolean; data: any }>('/services/nettv/subscribers/pwd/reset', {
            method: 'PATCH',
            body: JSON.stringify(payload)
        });
    },

    async getNetTVPackages(page = 1, perPage = 20) {
        const params = new URLSearchParams({
            page: page.toString(),
            perPage: perPage.toString(),
        });

        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/packages?${params.toString()}`
        );
    },

    async getNetTVPackageConfigs(serial: string) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/config/${encodeURIComponent(serial)}/packages`
        );
    },

    async getNetTVPackageConfig(serial: string, packageId: string | number) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/config/${encodeURIComponent(serial)}/packages/${encodeURIComponent(String(packageId))}`
        );
    },

    async getNetTVSTBs(page = 1, perPage = 20, subscriberId?: string) {
        const params = new URLSearchParams({
            page: page.toString(),
            perPage: perPage.toString(),
        });
        if (subscriberId) params.append('subscriberId', subscriberId);

        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/stbs?${params.toString()}`
        );
    },

    async getNetTVModels(page = 1, perPage = 100) {
        const params = new URLSearchParams({ page: page.toString(), perPage: perPage.toString() });
        return apiRequest<{ success: boolean; data: any }>(`/services/nettv/models?${params.toString()}`);
    },

    async getNetTVVendors(page = 1, perPage = 100) {
        const params = new URLSearchParams({ page: page.toString(), perPage: perPage.toString() });
        return apiRequest<{ success: boolean; data: any }>(`/services/nettv/vendors?${params.toString()}`);
    },

    async getNetTVMacReplaceReasons() {
        return apiRequest<{ success: boolean; data: any }>('/services/nettv/mac/replace-reasons/config');
    },

    async getNetTVOrders(page = 1, perPage = 20, username?: string) {
        const params = new URLSearchParams({ page: page.toString(), perPage: perPage.toString() });
        if (username) params.append('username', username);
        return apiRequest<{ success: boolean; data: any }>(`/services/nettv/subscribers/orders?${params.toString()}`);
    },

    async getNetTVOrder(orderId: string | number) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/subscribers/orders/${encodeURIComponent(String(orderId))}`
        );
    },

    async getNetTVInvoicePrint(companyPaymentId: string) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/invoices/${encodeURIComponent(companyPaymentId)}/print`
        );
    },

    async getNetTVCreditNotePrint(companyPaymentId: string) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/credit-notes/${encodeURIComponent(companyPaymentId)}/print`
        );
    },

    async createNetTVSTB(payload: any) {
        return apiRequest<{ success: boolean; data: any }>('/services/nettv/stbs', {
            method: 'POST',
            body: JSON.stringify(payload)
        });
    },

    async updateNetTVSTB(serial: string, payload: any) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/stbs/${encodeURIComponent(serial)}`,
            { method: 'PATCH', body: JSON.stringify(payload) }
        );
    },

    async addNetTVSubscriberSTB(username: string, payload: any) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/subscribers/${encodeURIComponent(username)}/stbs`,
            { method: 'POST', body: JSON.stringify(payload) }
        );
    },

    async removeNetTVSubscriberSTB(username: string, serial: string, payload: any) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/subscribers/${encodeURIComponent(username)}/stbs/${encodeURIComponent(serial)}`,
            { method: 'DELETE', body: JSON.stringify(payload) }
        );
    },

    async replaceNetTVSubscriberSTB(username: string, serial: string, payload: any) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/subscribers/${encodeURIComponent(username)}/replace/stb/${encodeURIComponent(serial)}`,
            { method: 'POST', body: JSON.stringify(payload) }
        );
    },

    async subscribeNetTVPackages(serial: string, payload: {
        pos: string;
        created_by: string;
        payment_gateway: string;
        packages: Array<{ package_sale_id: number; qty: number }>;
        send_mail?: number;
    }) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/stbs/${encodeURIComponent(serial)}/packages`,
            { method: 'POST', body: JSON.stringify(payload) }
        );
    },

    async cancelNetTVPackage(serial: string, payload: any) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/stbs/${encodeURIComponent(serial)}/packages`,
            { method: 'PATCH', body: JSON.stringify(payload) }
        );
    },

    async getNetTVSTB(serial: string) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/nettv/stbs/${encodeURIComponent(serial)}`
        );
    },

    async getNetTVResellerInfo() {
        return apiRequest<{ success: boolean; data: any; configured?: boolean }>('/services/nettv/reseller/info');
    },

    async getNetTVCountries() {
        return apiRequest<{ success: boolean; data: any }>('/services/nettv/countries');
    },

    async syncNetTVSubscriber(customerId: number | string) {
        return apiRequest<{ success: boolean; data: any; message?: string }>(
            `/customer/${encodeURIComponent(String(customerId))}/sync/nettv`,
            { method: 'POST' }
        );
    },

    // Mikrotik Operations
    async getMikrotikResources() {
        return apiRequest<{ success: boolean; data: any }>('/services/mikrotik/resources');
    },

    async getMikrotikInterfaces() {
        return apiRequest<{ success: boolean; data: any }>('/services/mikrotik/interfaces');
    },

    async getMikrotikDHCPLeases() {
        return apiRequest<{ success: boolean; data: any }>('/services/mikrotik/dhcp-leases');
    },

    // Yeastar Operations
    async getYeastarExtensions() {
        return apiRequest<{ success: boolean; data: any }>('/services/yeastar/extensions');
    },

    async getYeastarActiveCalls() {
        return apiRequest<{ success: boolean; data: any }>('/services/yeastar/active-calls');
    },

    async getYeastarSystemInfo() {
        return apiRequest<{ success: boolean; data: any }>('/services/yeastar/system-info');
    },

    // Tshul Operations
    async getTshulCustomers(page = 1, limit = 20) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/tshul/customers?page=${page}&limit=${limit}`
        );
    },

    async createTshulCustomer(customerData: any) {
        return apiRequest<{ success: boolean; data: any }>('/services/tshul/customers', {
            method: 'POST',
            body: JSON.stringify(customerData)
        });
    },

    // Radius Operations
    async getRadiusUsers(limit = 100, offset = 0) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/radius/users?limit=${limit}&offset=${offset}`
        );
    },

    async createRadiusUser(username: string, password: string, attributes?: any) {
        return apiRequest<{ success: boolean; data: any }>('/services/radius/users', {
            method: 'POST',
            body: JSON.stringify({ username, password, attributes })
        });
    },

    async deleteRadiusUser(username: string) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/radius/users/${username}`,
            { method: 'DELETE' }
        );
    },

    async getActiveAccounting() {
        return apiRequest<{
            success: boolean;
            data: {
                code: string;
                name: string;
                category: string;
                isEnabled: boolean;
                isActive: boolean;
                baseUrl?: string;
                supportsCustomers?: boolean;
                supportsItems?: boolean;
                supportsSales?: boolean;
            } | null;
        }>('/services/accounting/active', { suppressToast: true });
    },

    async getAccountingDashboard(provider?: string) {
        const prefix = provider && provider !== 'ACTIVE'
            ? `/services/accounting/${encodeURIComponent(provider)}`
            : `/services/accounting`;
        return apiRequest<{ success: boolean; provider?: string; providerName?: string; data: any }>(`${prefix}/dashboard`);
    },

    async listAccountingResources(resource: string, provider?: string) {
        const prefix = provider && provider !== 'ACTIVE'
            ? `/services/accounting/${encodeURIComponent(provider)}`
            : `/services/accounting`;
        return apiRequest<{ success: boolean; provider?: string; data: any[] }>(`${prefix}/${resource}`);
    },

    async getAccountingResource(provider: string | undefined, resource: string, id: string | number) {
        const prefix = provider && provider !== 'ACTIVE'
            ? `/services/accounting/${encodeURIComponent(provider)}`
            : `/services/accounting`;
        return apiRequest<{ success: boolean; provider?: string; data: any }>(`${prefix}/${resource}/${encodeURIComponent(String(id))}`);
    },

    async createAccountingResource(provider: string | undefined, resource: string, data: any) {
        const prefix = provider && provider !== 'ACTIVE'
            ? `/services/accounting/${encodeURIComponent(provider)}`
            : `/services/accounting`;
        return apiRequest<{ success: boolean; provider?: string; data: any }>(`${prefix}/${resource}`, {
            method: "POST",
            body: JSON.stringify(data)
        });
    },

    async updateAccountingResource(provider: string | undefined, resource: string, id: string | number, data: any) {
        const prefix = provider && provider !== 'ACTIVE'
            ? `/services/accounting/${encodeURIComponent(provider)}`
            : `/services/accounting`;
        return apiRequest<{ success: boolean; provider?: string; data: any }>(`${prefix}/${resource}/${encodeURIComponent(String(id))}`, {
            method: "PUT",
            body: JSON.stringify(data)
        });
    },

    async deleteAccountingResource(provider: string | undefined, resource: string, id: string | number) {
        const prefix = provider && provider !== 'ACTIVE'
            ? `/services/accounting/${encodeURIComponent(provider)}`
            : `/services/accounting`;
        return apiRequest<{ success: boolean; provider?: string; data: any }>(`${prefix}/${resource}/${encodeURIComponent(String(id))}`, {
            method: "DELETE"
        });
    },

    async getActiveVoip() {
        return apiRequest<{
            success: boolean;
            data: {
                code: string;
                name: string;
                category: string;
                isEnabled: boolean;
                isActive: boolean;
                baseUrl?: string;
            } | null;
        }>('/voip/active', { suppressToast: true });
    },

    async getRadiusUser(username: string) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/radius/users/${username}`
        );
    },

    async getRadiusAccounting(username: string) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/radius/act/${username}`
        );
    },

    async getRadiusStats() {
        return apiRequest<{ success: boolean; data: any }>('/services/radius/stats');
    },

    async getRadiusTable(table: string, limit = 500, offset = 0) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/radius/tables/${encodeURIComponent(table)}?limit=${limit}&offset=${offset}`
        );
    },

    async sendRadiusCoA(username: string, payload: any) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/radius/users/${username}/coa`,
            {
                method: 'POST',
                body: JSON.stringify(payload)
            }
        );
    },

    // eSewa Operations
    async processEsewaPayment(paymentData: any) {
        return apiRequest<{ success: boolean; data: any }>('/services/esewa/payment', {
            method: 'POST',
            body: JSON.stringify(paymentData)
        });
    },

    async verifyEsewaPayment(transactionId: string) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/esewa/payment/verify/${transactionId}`
        );
    },

    // Khalti Operations
    async processKhaltiPayment(paymentData: any) {
        return apiRequest<{ success: boolean; data: any }>('/services/khalti/payment', {
            method: 'POST',
            body: JSON.stringify(paymentData)
        });
    },

    async verifyKhaltiPayment(token: string) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/khalti/payment/verify/${token}`
        );
    },

    // External Payment Operations
    async processExternalPayment(paymentData: any) {
        return apiRequest<{ success: boolean; data: any }>('/services/externalpayment/payment', {
            method: 'POST',
            body: JSON.stringify(paymentData)
        });
    },

    async verifyExternalPayment(transactionId: string) {
        return apiRequest<{ success: boolean; data: any }>(
            `/services/externalpayment/payment/verify/${transactionId}`
        );
    },

    async getExternalPaymentConfig() {
        return apiRequest<any>('/settings/externalpayment/config');
    },

    async saveExternalPaymentConfig(config: any) {
        return apiRequest<any>('/settings/externalpayment/config', {
            method: 'PUT',
            body: JSON.stringify(config)
        });
    },

    async getExternalPaymentTransactions(params?: { page?: number; limit?: number; status?: string; search?: string }) {
        const query = new URLSearchParams();
        if (params?.page) query.set('page', String(params.page));
        if (params?.limit) query.set('limit', String(params.limit));
        if (params?.status && params.status !== 'ALL') query.set('status', params.status);
        if (params?.search) query.set('search', params.search);
        return apiRequest<any>(`/externalpayment/transactions?${query.toString()}`);
    },

    async testPushRecharge(data: any) {
        return apiRequest<any>('/externalpayment/test-recharge', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    },

    async externalPaymentInquiry(requestId: string) {
        return apiRequest<any>(`/externalpayment/inquiry/${encodeURIComponent(requestId)}`);
    },

    // Health Check
    async getServicesHealth() {
        return apiRequest<{
            status: string;
            timestamp: string;
            version: string;
            services: Record<string, string>;
        }>('/services/health');
    }
};

export const VoipAPI = {
    async getActiveVoip() {
        return ServicesAPI.getActiveVoip();
    },

    async getStatus() {
        return apiRequest<{
            success: boolean;
            enabled?: boolean;
            connected?: boolean;
            provider?: string | null;
            providerName?: string;
            data: any;
        }>('/voip/status', { suppressToast: true });
    },

    async getMyExtensionCalls() {
        return apiRequest<any>('/voip/calls/my-extension', { suppressToast: true });
    },

    async getExtensionsDb() {
        return apiRequest<any>('/voip/extensions/db', { suppressToast: true });
    },

    async syncAll() {
        return apiRequest<{ success: boolean; data?: any; message?: string }>('/voip/sync/all', {
            method: 'POST'
        });
    }
};

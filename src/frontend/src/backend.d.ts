import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface TransformationOutput {
    status: bigint;
    body: Uint8Array;
    headers: Array<http_header>;
}
export interface ExchangeRate {
    year: bigint;
    rateToChf: number;
    currency: Currency;
}
export interface http_header {
    value: string;
    name: string;
}
export interface http_request_result {
    status: bigint;
    body: Uint8Array;
    headers: Array<http_header>;
}
export interface Transaction {
    id: string;
    fee: number;
    feeChf: number;
    assetId: string;
    date: string;
    totalChf: number;
    notes: string;
    quantity: number;
    txType: TxType;
    priceChf: number;
}
export interface Holding {
    id: string;
    totalValueChf: number;
    assetId: string;
    year: bigint;
    notes: string;
    quantity: number;
    priceChf: number;
}
export interface TransformationInput {
    context: Uint8Array;
    response: http_request_result;
}
export interface NNSSnapshot {
    importedAt: string;
    icpBalance: number;
    neurons: Array<NeuronInfo>;
}
export interface Asset {
    id: string;
    name: string;
    assetType: AssetType;
    symbol: string;
}
export interface NeuronInfo {
    id: string;
    maturityIcp: number;
    stakeIcp: number;
    dissolveDelaySecs: bigint;
    state: string;
}
export interface IncomeEntry {
    id: string;
    assetId: string;
    period: string;
    date: string;
    amountAsset: number;
    year: bigint;
    incomeType: IncomeType;
    notes: string;
    valueChf: number;
}
export interface UserProfile {
    name: string;
}
export enum AssetType {
    stablecoin = "stablecoin",
    other = "other",
    crypto = "crypto"
}
export enum Currency {
    EUR = "EUR",
    USD = "USD"
}
export enum IncomeType {
    interest = "interest",
    staking = "staking",
    other = "other",
    airdrop = "airdrop"
}
export enum TxType {
    buy = "buy",
    interest = "interest",
    transfer_out = "transfer_out",
    sell = "sell",
    transfer_in = "transfer_in",
    staking_reward = "staking_reward"
}
export enum UserRole {
    admin = "admin",
    user = "user",
    guest = "guest"
}
export interface backendInterface {
    assignCallerUserRole(user: Principal, role: UserRole): Promise<void>;
    clearAllData(): Promise<void>;
    createAsset(symbol: string, name: string, assetType: AssetType): Promise<Asset>;
    createHolding(assetId: string, year: bigint, quantity: number, priceChf: number, totalValueChf: number, notes: string): Promise<Holding>;
    createIncomeEntry(assetId: string, year: bigint, period: string, incomeType: IncomeType, amountAsset: number, valueChf: number, date: string, notes: string): Promise<IncomeEntry>;
    createTransaction(assetId: string, date: string, txType: TxType, quantity: number, priceChf: number, totalChf: number, fee: number, feeChf: number, notes: string): Promise<Transaction>;
    deleteAsset(id: string): Promise<void>;
    deleteHolding(id: string): Promise<void>;
    deleteIncomeEntry(id: string): Promise<void>;
    deleteTransaction(id: string): Promise<void>;
    fetchNNSSnapshot(): Promise<NNSSnapshot | null>;
    getAllAssets(): Promise<Array<Asset>>;
    getCallerUserProfile(): Promise<UserProfile | null>;
    getCallerUserRole(): Promise<UserRole>;
    getCanisterPrincipal(): Promise<Principal>;
    getExchangeRate(year: bigint, currency: Currency): Promise<ExchangeRate>;
    getHoldingsByYear(year: bigint): Promise<Array<Holding>>;
    getIncomeEntriesByAsset(assetId: string): Promise<Array<IncomeEntry>>;
    getIncomeEntriesByYear(year: bigint): Promise<Array<IncomeEntry>>;
    getTransactionsByAsset(assetId: string): Promise<Array<Transaction>>;
    getTransactionsByYear(year: bigint): Promise<Array<Transaction>>;
    getUserProfile(user: Principal): Promise<UserProfile | null>;
    importNNSData(_year: bigint): Promise<NNSSnapshot>;
    importNNSDataForPrincipal(principalText: string, _year: bigint): Promise<NNSSnapshot>;
    isCallerAdmin(): Promise<boolean>;
    loadSampleData(): Promise<void>;
    readAsset(id: string): Promise<Asset>;
    readHolding(id: string): Promise<Holding>;
    readIncomeEntry(id: string): Promise<IncomeEntry>;
    readTransaction(id: string): Promise<Transaction>;
    saveCallerUserProfile(profile: UserProfile): Promise<void>;
    setExchangeRate(year: bigint, currency: Currency, rateToChf: number): Promise<void>;
    transform(input: TransformationInput): Promise<TransformationOutput>;
    updateAsset(id: string, symbol: string, name: string, assetType: AssetType): Promise<Asset>;
    updateHolding(id: string, assetId: string, year: bigint, quantity: number, priceChf: number, totalValueChf: number, notes: string): Promise<Holding>;
    updateIncomeEntry(id: string, assetId: string, year: bigint, period: string, incomeType: IncomeType, amountAsset: number, valueChf: number, date: string, notes: string): Promise<IncomeEntry>;
    updateTransaction(id: string, assetId: string, date: string, txType: TxType, quantity: number, priceChf: number, totalChf: number, fee: number, feeChf: number, notes: string): Promise<Transaction>;
}

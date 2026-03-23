import Map "mo:core/Map";
import Text "mo:core/Text";
import Time "mo:core/Time";
import Principal "mo:core/Principal";
import Nat "mo:core/Nat";
import Nat64 "mo:core/Nat64";
import Array "mo:core/Array";
import Runtime "mo:core/Runtime";
import Iter "mo:core/Iter";
import Order "mo:core/Order";
import Float "mo:core/Float";

import MixinAuthorization "authorization/MixinAuthorization";
import AccessControl "authorization/access-control";
import OutCall "http-outcalls/outcall";

actor self {
  type AssetType = {
    #crypto;
    #stablecoin;
    #other;
  };

  type Asset = {
    id : Text;
    symbol : Text;
    name : Text;
    assetType : AssetType;
  };

  module Asset {
    public func compare(a1 : Asset, a2 : Asset) : Order.Order {
      Text.compare(a1.symbol, a2.symbol);
    };
  };

  type Holding = {
    id : Text;
    assetId : Text;
    year : Nat;
    quantity : Float;
    priceChf : Float;
    totalValueChf : Float;
    notes : Text;
  };

  module Holding {
    public func compare(h1 : Holding, h2 : Holding) : Order.Order {
      Text.compare(h1.assetId, h2.assetId);
    };
  };

  type IncomeType = {
    #staking;
    #interest;
    #airdrop;
    #other;
  };

  type IncomeEntry = {
    id : Text;
    assetId : Text;
    year : Nat;
    period : Text;
    incomeType : IncomeType;
    amountAsset : Float;
    valueChf : Float;
    date : Text;
    notes : Text;
  };

  type TxType = {
    #buy;
    #sell;
    #transfer_in;
    #transfer_out;
    #staking_reward;
    #interest;
  };

  type Transaction = {
    id : Text;
    assetId : Text;
    date : Text;
    txType : TxType;
    quantity : Float;
    priceChf : Float;
    totalChf : Float;
    fee : Float;
    feeChf : Float;
    notes : Text;
  };

  type Currency = {
    #USD;
    #EUR;
  };

  type ExchangeRate = {
    year : Nat;
    currency : Currency;
    rateToChf : Float;
  };

  type NeuronInfo = {
    id : Text;
    stakeIcp : Float;
    maturityIcp : Float;
    dissolveDelaySecs : Nat;
    state : Text;
  };

  type NNSSnapshot = {
    icpBalance : Float;
    neurons : [NeuronInfo];
    importedAt : Text;
  };

  public type UserProfile = {
    name : Text;
  };

  type UserData = {
    assets : Map.Map<Text, Asset>;
    holdings : Map.Map<Text, Holding>;
    incomeEntries : Map.Map<Text, IncomeEntry>;
    transactions : Map.Map<Text, Transaction>;
    exchangeRates : Map.Map<Text, ExchangeRate>;
  };

  module UserData {
    public func empty() : UserData {
      {
        assets = Map.empty<Text, Asset>();
        holdings = Map.empty<Text, Holding>();
        incomeEntries = Map.empty<Text, IncomeEntry>();
        transactions = Map.empty<Text, Transaction>();
        exchangeRates = Map.empty<Text, ExchangeRate>();
      };
    };
  };

  let userDataMap = Map.empty<Principal, UserData>();
  let nnsSnapshots = Map.empty<Principal, NNSSnapshot>();
  let nnsPrincipals = Map.empty<Principal, Text>();
  let userProfiles = Map.empty<Principal, UserProfile>();

  let accessControlState = AccessControl.initState();
  include MixinAuthorization(accessControlState);

  func generateId() : Text {
    Time.now().toText();
  };

  func getCurrencyKey(year : Nat, currency : Currency) : Text {
    year.toText() # "_" # (
      switch (currency) {
        case (#USD) { "USD" };
        case (#EUR) { "EUR" };
      }
    );
  };

  func getOrCreateUserData(principal : Principal) : UserData {
    switch (userDataMap.get(principal)) {
      case (null) {
        let newUserData = UserData.empty();
        userDataMap.add(principal, newUserData);
        newUserData;
      };
      case (?data) { data };
    };
  };

  public query func getCanisterPrincipal() : async Principal {
    Principal.fromActor(self);
  };

  public shared ({ caller }) func saveNNSPrincipal(principalText : Text) : async () {
    nnsPrincipals.add(caller, principalText);
  };

  public query ({ caller }) func getNNSPrincipal() : async ?Text {
    nnsPrincipals.get(caller);
  };

  public query ({ caller }) func getCallerUserProfile() : async ?UserProfile {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can view profiles");
    };
    userProfiles.get(caller);
  };

  public query ({ caller }) func getUserProfile(user : Principal) : async ?UserProfile {
    if (caller != user and not AccessControl.isAdmin(accessControlState, caller)) {
      Runtime.trap("Unauthorized: Can only view your own profile");
    };
    userProfiles.get(user);
  };

  public shared ({ caller }) func saveCallerUserProfile(profile : UserProfile) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can save profiles");
    };
    userProfiles.add(caller, profile);
  };

  public shared ({ caller }) func createAsset(symbol : Text, name : Text, assetType : AssetType) : async Asset {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can create assets");
    };

    let id = generateId();
    let asset : Asset = {
      id;
      symbol;
      name;
      assetType;
    };

    let userData = getOrCreateUserData(caller);
    userData.assets.add(id, asset);
    asset;
  };

  public query ({ caller }) func readAsset(id : Text) : async Asset {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can read assets");
    };

    let userData = getOrCreateUserData(caller);
    switch (userData.assets.get(id)) {
      case (null) { Runtime.trap("Asset not found") };
      case (?asset) { asset };
    };
  };

  public shared ({ caller }) func updateAsset(id : Text, symbol : Text, name : Text, assetType : AssetType) : async Asset {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can update assets");
    };

    let asset : Asset = {
      id;
      symbol;
      name;
      assetType;
    };

    let userData = getOrCreateUserData(caller);
    userData.assets.add(id, asset);
    asset;
  };

  public shared ({ caller }) func deleteAsset(id : Text) : async () {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can delete assets");
    };

    let userData = getOrCreateUserData(caller);
    userData.assets.remove(id);
  };

  public query ({ caller }) func getAllAssets() : async [Asset] {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can get assets");
    };

    let userData = getOrCreateUserData(caller);
    userData.assets.values().toArray().sort();
  };

  public shared ({ caller }) func createHolding(assetId : Text, year : Nat, quantity : Float, priceChf : Float, totalValueChf : Float, notes : Text) : async Holding {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can create holdings");
    };

    let id = generateId();
    let holding : Holding = {
      id;
      assetId;
      year;
      quantity;
      priceChf;
      totalValueChf;
      notes;
    };

    let userData = getOrCreateUserData(caller);
    userData.holdings.add(id, holding);
    holding;
  };

  public query ({ caller }) func readHolding(id : Text) : async Holding {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can read holdings");
    };

    let userData = getOrCreateUserData(caller);
    switch (userData.holdings.get(id)) {
      case (null) { Runtime.trap("Holding not found") };
      case (?holding) { holding };
    };
  };

  public shared ({ caller }) func updateHolding(id : Text, assetId : Text, year : Nat, quantity : Float, priceChf : Float, totalValueChf : Float, notes : Text) : async Holding {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can update holdings");
    };

    let holding : Holding = {
      id;
      assetId;
      year;
      quantity;
      priceChf;
      totalValueChf;
      notes;
    };

    let userData = getOrCreateUserData(caller);
    userData.holdings.add(id, holding);
    holding;
  };

  public shared ({ caller }) func deleteHolding(id : Text) : async () {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can delete holdings");
    };

    let userData = getOrCreateUserData(caller);
    userData.holdings.remove(id);
  };

  public query ({ caller }) func getHoldingsByYear(year : Nat) : async [Holding] {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can get holdings");
    };

    let userData = getOrCreateUserData(caller);
    userData.holdings.values().toArray().filter(func(h) { h.year == year });
  };

  public shared ({ caller }) func createIncomeEntry(assetId : Text, year : Nat, period : Text, incomeType : IncomeType, amountAsset : Float, valueChf : Float, date : Text, notes : Text) : async IncomeEntry {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can create income entries");
    };

    let id = generateId();
    let entry : IncomeEntry = {
      id;
      assetId;
      year;
      period;
      incomeType;
      amountAsset;
      valueChf;
      date;
      notes;
    };

    let userData = getOrCreateUserData(caller);
    userData.incomeEntries.add(id, entry);
    entry;
  };

  public query ({ caller }) func readIncomeEntry(id : Text) : async IncomeEntry {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can read income entries");
    };

    let userData = getOrCreateUserData(caller);
    switch (userData.incomeEntries.get(id)) {
      case (null) { Runtime.trap("Income entry not found") };
      case (?entry) { entry };
    };
  };

  public shared ({ caller }) func updateIncomeEntry(id : Text, assetId : Text, year : Nat, period : Text, incomeType : IncomeType, amountAsset : Float, valueChf : Float, date : Text, notes : Text) : async IncomeEntry {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can update income entries");
    };

    let entry : IncomeEntry = {
      id;
      assetId;
      year;
      period;
      incomeType;
      amountAsset;
      valueChf;
      date;
      notes;
    };

    let userData = getOrCreateUserData(caller);
    userData.incomeEntries.add(id, entry);
    entry;
  };

  public shared ({ caller }) func deleteIncomeEntry(id : Text) : async () {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can delete income entries");
    };

    let userData = getOrCreateUserData(caller);
    userData.incomeEntries.remove(id);
  };

  public query ({ caller }) func getIncomeEntriesByYear(year : Nat) : async [IncomeEntry] {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can get income entries");
    };

    let userData = getOrCreateUserData(caller);
    userData.incomeEntries.values().toArray().filter(func(e) { e.year == year });
  };

  public query ({ caller }) func getIncomeEntriesByAsset(assetId : Text) : async [IncomeEntry] {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can get income entries");
    };

    let userData = getOrCreateUserData(caller);
    userData.incomeEntries.values().toArray().filter(func(e) { e.assetId == assetId });
  };

  public shared ({ caller }) func createTransaction(assetId : Text, date : Text, txType : TxType, quantity : Float, priceChf : Float, totalChf : Float, fee : Float, feeChf : Float, notes : Text) : async Transaction {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can create transactions");
    };

    let id = generateId();
    let tx : Transaction = {
      id;
      assetId;
      date;
      txType;
      quantity;
      priceChf;
      totalChf;
      fee;
      feeChf;
      notes;
    };

    let userData = getOrCreateUserData(caller);
    userData.transactions.add(id, tx);
    tx;
  };

  public query ({ caller }) func readTransaction(id : Text) : async Transaction {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can read transactions");
    };

    let userData = getOrCreateUserData(caller);
    switch (userData.transactions.get(id)) {
      case (null) { Runtime.trap("Transaction not found") };
      case (?tx) { tx };
    };
  };

  public shared ({ caller }) func updateTransaction(id : Text, assetId : Text, date : Text, txType : TxType, quantity : Float, priceChf : Float, totalChf : Float, fee : Float, feeChf : Float, notes : Text) : async Transaction {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can update transactions");
    };

    let tx : Transaction = {
      id;
      assetId;
      date;
      txType;
      quantity;
      priceChf;
      totalChf;
      fee;
      feeChf;
      notes;
    };

    let userData = getOrCreateUserData(caller);
    userData.transactions.add(id, tx);
    tx;
  };

  public shared ({ caller }) func deleteTransaction(id : Text) : async () {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can delete transactions");
    };

    let userData = getOrCreateUserData(caller);
    userData.transactions.remove(id);
  };

  public query ({ caller }) func getTransactionsByYear(_year : Nat) : async [Transaction] {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can get transactions");
    };

    let userData = getOrCreateUserData(caller);
    userData.transactions.values().toArray();
  };

  public query ({ caller }) func getTransactionsByAsset(assetId : Text) : async [Transaction] {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can get transactions");
    };

    let userData = getOrCreateUserData(caller);
    userData.transactions.values().toArray().filter(func(t) { t.assetId == assetId });
  };

  public shared ({ caller }) func setExchangeRate(year : Nat, currency : Currency, rateToChf : Float) : async () {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can set exchange rates");
    };

    let rate : ExchangeRate = { year; currency; rateToChf };
    let userData = getOrCreateUserData(caller);
    userData.exchangeRates.add(getCurrencyKey(year, currency), rate);
  };

  public query ({ caller }) func getExchangeRate(year : Nat, currency : Currency) : async ExchangeRate {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can get exchange rates");
    };

    let userData = getOrCreateUserData(caller);
    switch (userData.exchangeRates.get(getCurrencyKey(year, currency))) {
      case (null) { Runtime.trap("Exchange rate not found") };
      case (?rate) { rate };
    };
  };

  public query func transform(input : OutCall.TransformationInput) : async OutCall.TransformationOutput {
    OutCall.transform(input);
  };

  public shared func importNNSData(_ : Nat) : async NNSSnapshot {
    {
      icpBalance = 0.0;
      neurons = [];
      importedAt = Time.now().toText();
    };
  };

  // Fetches real ICP balance and neuron data from ICP Ledger and NNS Governance Canister.
  // Neuron data is only returned if this canister's principal has been added as a Hotkey
  // to the user's neuron(s) in the NNS.
  public shared ({ caller }) func importNNSDataForPrincipal(principalText : Text, _ : Nat) : async NNSSnapshot {
    // ICP Ledger actor interface (ICRC-1)
    type LedgerAccount = { owner : Principal; subaccount : ?Blob };
    let ledger = actor ("ryjl3-tyaaa-aaaaa-aaaba-cai") : actor {
      icrc1_balance_of : query (LedgerAccount) -> async Nat;
    };

    // NNS Governance actor interface
    type GovNeuronId = { id : Nat64 };
    type GovDissolveState = {
      #DissolveDelaySeconds : Nat64;
      #WhenDissolvedTimestampSeconds : Nat64;
    };
    type GovNeuron = {
      id : ?GovNeuronId;
      cached_neuron_stake_e8s : Nat64;
      maturity_e8s_equivalent : Nat64;
      dissolve_state : ?GovDissolveState;
    };
    type GovListNeurons = {
      neuron_ids : [Nat64];
      include_neurons_readable_by_caller : Bool;
      of_principal : ?Principal;
    };
    type GovListNeuronsResponse = { full_neurons : [GovNeuron] };
    let governance = actor ("rrkah-fqaaa-aaaaa-aaaaq-cai") : actor {
      list_neurons : (GovListNeurons) -> async GovListNeuronsResponse;
    };

    // Parse user principal
    let userPrincipal = Principal.fromText(principalText);

    // Fetch ICP balance from ICP Ledger
    let balanceE8s = await ledger.icrc1_balance_of({ owner = userPrincipal; subaccount = null });
    let icpBalance = balanceE8s.toFloat() / 100_000_000.0;

    // Fetch neurons from NNS Governance Canister
    // Only returns neurons where this canister is a registered Hotkey
    let govResponse = await governance.list_neurons({
      neuron_ids = [];
      include_neurons_readable_by_caller = true;
      of_principal = ?userPrincipal;
    });

    // Map Governance neurons to NeuronInfo
    let neurons = govResponse.full_neurons.map(
      func(gn : GovNeuron) : NeuronInfo {
        let id = switch (gn.id) {
          case (?nid) { nid.id.toText() };
          case null { "0" };
        };
        let stakeIcp = gn.cached_neuron_stake_e8s.toNat().toFloat() / 100_000_000.0;
        let maturityIcp = gn.maturity_e8s_equivalent.toNat().toFloat() / 100_000_000.0;
        let (dissolveDelaySecs, state) = switch (gn.dissolve_state) {
          case (?(#DissolveDelaySeconds(secs))) {
            if (secs == 0) { (0 : Nat, "dissolved") } else {
              (secs.toNat(), "locked");
            };
          };
          case (?(#WhenDissolvedTimestampSeconds(_))) {
            (0 : Nat, "dissolving");
          };
          case null { (0 : Nat, "unknown") };
        };
        { id; stakeIcp; maturityIcp; dissolveDelaySecs; state };
      },
    );

    let snapshot : NNSSnapshot = {
      icpBalance;
      neurons;
      importedAt = Time.now().toText();
    };

    nnsSnapshots.add(caller, snapshot);
    snapshot;
  };

  public query ({ caller }) func fetchNNSSnapshot() : async ?NNSSnapshot {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can fetch NNS snapshot");
    };

    nnsSnapshots.get(caller);
  };

  public shared ({ caller }) func clearAllData() : async () {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized: Only users can clear data");
    };

    let userData = getOrCreateUserData(caller);
    userData.assets.clear();
    userData.holdings.clear();
    userData.incomeEntries.clear();
    userData.transactions.clear();
    userData.exchangeRates.clear();
  };
};

import { describe, it, expect, beforeEach } from 'vitest';
import { Cl } from '@stacks/transactions';

const accounts = simnet.getAccounts();
const deployer = accounts.get('deployer')!;
const wallet1 = accounts.get('wallet_1')!;
const wallet2 = accounts.get('wallet_2')!;
const wallet3 = accounts.get('wallet_3')!;

describe('Simple Payment Splitter Tests', () => {
  
  beforeEach(() => {
    simnet.setEpoch('3.0');
  });

  describe('Add Recipient', () => {
    it('should allow owner to add recipient', () => {
      const { result } = simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'add-recipient',
        [Cl.principal(wallet1), Cl.uint(50)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it('should reject non-owner from adding recipient', () => {
      const { result } = simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'add-recipient',
        [Cl.principal(wallet2), Cl.uint(50)],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(100)); // err-owner-only
    });

    it('should reject adding recipient with zero shares', () => {
      const { result } = simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'add-recipient',
        [Cl.principal(wallet1), Cl.uint(0)],
        deployer
      );
      expect(result).toBeErr(Cl.uint(102)); // err-invalid-shares
    });

    it('should reject adding duplicate recipient', () => {
      simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'add-recipient',
        [Cl.principal(wallet1), Cl.uint(50)],
        deployer
      );
      
      const { result } = simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'add-recipient',
        [Cl.principal(wallet1), Cl.uint(30)],
        deployer
      );
      expect(result).toBeErr(Cl.uint(103)); // err-already-exists
    });
  });

  describe('Update Recipient Shares', () => {
    beforeEach(() => {
      simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'add-recipient',
        [Cl.principal(wallet1), Cl.uint(50)],
        deployer
      );
    });

    it('should allow owner to update recipient shares', () => {
      const { result } = simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'update-recipient-shares',
        [Cl.principal(wallet1), Cl.uint(75)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it('should reject updating non-existent recipient', () => {
      const { result } = simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'update-recipient-shares',
        [Cl.principal(wallet2), Cl.uint(50)],
        deployer
      );
      expect(result).toBeErr(Cl.uint(104)); // err-not-found
    });
  });

  describe('Remove Recipient', () => {
    beforeEach(() => {
      simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'add-recipient',
        [Cl.principal(wallet1), Cl.uint(50)],
        deployer
      );
    });

    it('should allow owner to remove recipient', () => {
      const { result } = simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'remove-recipient',
        [Cl.principal(wallet1)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it('should reject removing non-existent recipient', () => {
      const { result } = simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'remove-recipient',
        [Cl.principal(wallet2)],
        deployer
      );
      expect(result).toBeErr(Cl.uint(104)); // err-not-found
    });
  });

  describe('Deposit', () => {
    it('should allow anyone to deposit funds', () => {
      const { result } = simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'deposit',
        [Cl.uint(1000000)],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it('should reject zero amount deposits', () => {
      const { result } = simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'deposit',
        [Cl.uint(0)],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(105)); // err-insufficient-amount
    });
  });

  describe('Withdraw', () => {
    beforeEach(() => {
      // Add recipients
      simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'add-recipient',
        [Cl.principal(wallet1), Cl.uint(50)],
        deployer
      );
      simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'add-recipient',
        [Cl.principal(wallet2), Cl.uint(30)],
        deployer
      );
      
      // Deposit funds
      simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'deposit',
        [Cl.uint(1000000)],
        deployer
      );
    });

    it('should allow recipient to withdraw their share', () => {
      const { result } = simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'withdraw',
        [],
        wallet1
      );
      expect(result).toBeOk(Cl.uint(625000)); // 50/80 of 1000000
    });

    it('should reject withdrawal from non-recipient', () => {
      const { result } = simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'withdraw',
        [],
        wallet3
      );
      expect(result).toBeErr(Cl.uint(101)); // err-invalid-recipient
    });
  });

  describe('Read-only Functions', () => {
    beforeEach(() => {
      simnet.callPublicFn(
        'Simple-Payment_Splitter',
        'add-recipient',
        [Cl.principal(wallet1), Cl.uint(50)],
        deployer
      );
    });

    it('should return correct recipient shares', () => {
      const { result } = simnet.callReadOnlyFn(
        'Simple-Payment_Splitter',
        'get-recipient-shares',
        [Cl.principal(wallet1)],
        deployer
      );
      expect(result).toBeUint(50);
    });

    it('should return total shares', () => {
      const { result } = simnet.callReadOnlyFn(
        'Simple-Payment_Splitter',
        'get-total-shares',
        [],
        deployer
      );
      expect(result).toBeUint(50);
    });

    it('should calculate recipient amount correctly', () => {
      const { result } = simnet.callReadOnlyFn(
        'Simple-Payment_Splitter',
        'calculate-recipient-amount',
        [Cl.principal(wallet1), Cl.uint(1000000)],
        deployer
      );
      expect(result).toBeUint(1000000); // 50/50 = 100%
    });
  });
});
package warmpocketen

import (
	"strings"
	"testing"

	"chain"
)

const testPkgPath = "gno.land/r/g1l4ummjltcfraqysyklw3vchf2vwl85fqnssupe/warmpocket"

var (
	alice = address("g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5")
	bob   = address("g1us8428u2a5satrlxzagqqa5m6vmuze025anjlj")
)

func fundRealm() {
	testing.IssueCoins(testing.NewCodeRealm(testPkgPath).Address(), chain.NewCoins(chain.Coin{denom, 10000000}))
}

func TestInstantGiftLifecycle(cur realm, t *testing.T) {
	fundRealm()
	testing.SetRealm(testing.NewUserRealm(alice))
	testing.SetOriginSend(chain.NewCoins(chain.Coin{denom, 1000}))

	id := CreateInstant(cross(cur), "claimcode01", "Lunch treat", "family", bob.String(), 1000)
	if id == "" {
		t.Fatal("expected gift id")
	}
	raw := GetByCode("claimcode01")
	if !strings.Contains(raw, "Lunch treat") {
		t.Fatalf("gift not found by code: %s", raw)
	}

	testing.SetRealm(testing.NewUserRealm(bob))
	testing.SetOriginSend(chain.NewCoins())
	claimed := Claim(cross(cur), "claimcode01")
	if claimed != id {
		t.Fatalf("unexpected claimed id: %s", claimed)
	}
	if !strings.Contains(GetGift(id), "|1|0|") {
		t.Fatalf("gift should be claimed: %s", GetGift(id))
	}
}

func TestPlanCancelRefundsSender(cur realm, t *testing.T) {
	fundRealm()
	testing.SetRealm(testing.NewUserRealm(alice))
	testing.SetOriginSend(chain.NewCoins(chain.Coin{denom, 3000}))

	id := CreatePlan(cross(cur), "plan_code_01", "Monthly allowance", "kids", bob.String(), 1000, 1, 3, 0)
	if !strings.Contains(GetGift(id), "1000") {
		t.Fatalf("unexpected plan: %s", GetGift(id))
	}

	canceled := Cancel(cross(cur), id)
	if canceled != id {
		t.Fatalf("unexpected canceled id: %s", canceled)
	}
	if !strings.Contains(GetGift(id), "|0|1|") {
		t.Fatalf("plan should be canceled: %s", GetGift(id))
	}
}

func TestReadOnlyHelpers(cur realm, t *testing.T) {
	if Ping() != version {
		t.Fatal("unexpected version")
	}
	if Count() != 0 {
		t.Fatal("fresh realm should be empty")
	}
	if IDAt(0) != "" {
		t.Fatal("out of range id should be empty")
	}
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError, type CreateBuyerPayload } from "../../api";
import { Card } from "../../components/Card";
import { QueryState } from "../../components/QueryState";
import { formatDate, formatMoney } from "../../lib/format";

function emptyForm(): CreateBuyerPayload {
  return { name: "", country: "Singapore", email: "" };
}

export function Buyers() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CreateBuyerPayload>(emptyForm());
  const [error, setError] = useState<string | null>(null);

  const { data: buyers, isLoading, error: loadError, refetch } = useQuery({
    queryKey: ["buyers"],
    queryFn: api.getBuyers,
  });
  const { data: orders } = useQuery({ queryKey: ["orders"], queryFn: () => api.listOrders() });

  const mutation = useMutation({
    mutationFn: (payload: CreateBuyerPayload) => api.createBuyer(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["buyers"] });
      setForm(emptyForm());
      setError(null);
    },
    onError: (err: unknown) => setError(err instanceof ApiError ? err.message : "Could not add buyer."),
  });

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    mutation.mutate(form);
  }

  function statsFor(buyerId: string) {
    const buyerOrders = (orders ?? []).filter((o) => o.buyerId === buyerId);
    const totalBusiness = buyerOrders.reduce((sum, o) => sum + o.amount, 0);
    const lastOrder = buyerOrders
      .map((o) => o.updatedAt)
      .sort()
      .at(-1);
    return { orderCount: buyerOrders.length, totalBusiness, lastOrder };
  }

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Buyers</h1>
        <p className="text-sm text-gray-500">
          Your own Singapore buyers (PRD F8.6) — buyers aren't shared across exporters.
        </p>
      </div>

      <Card>
        <h2 className="mb-3 font-semibold text-gray-900">Add a buyer</h2>
        <form onSubmit={onSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            required
            placeholder="Company name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Country"
            value={form.country}
            onChange={(e) => setForm({ ...form, country: e.target.value })}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <input
            required
            type="email"
            placeholder="Contact email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          {error && <p className="sm:col-span-3 text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50 sm:col-span-3 sm:w-fit"
          >
            {mutation.isPending ? "Adding…" : "Add buyer"}
          </button>
        </form>
      </Card>

      <QueryState isLoading={isLoading} error={loadError} onRetry={refetch}>
        <Card>
          <h2 className="mb-3 font-semibold text-gray-900">Your buyers ({buyers?.length ?? 0})</h2>
          {buyers && buyers.length === 0 && (
            <p className="text-sm text-gray-400">
              No buyers yet — add one above, then pick them when creating a new order.
            </p>
          )}
          <ul className="divide-y divide-gray-100">
            {buyers?.map((buyer) => {
              const stats = statsFor(buyer.id);
              return (
                <li key={buyer.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{buyer.name}</p>
                    <p className="text-xs text-gray-500">
                      {buyer.country} · {buyer.email}
                    </p>
                  </div>
                  <div className="text-right text-xs text-gray-500">
                    <p className="font-medium text-gray-900">{formatMoney(stats.totalBusiness, "SGD")}</p>
                    <p>
                      {stats.orderCount} order{stats.orderCount === 1 ? "" : "s"}
                      {stats.lastOrder ? ` · last ${formatDate(stats.lastOrder)}` : ""}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </QueryState>

      <p className="text-xs text-gray-400">
        Creating a trade order? Head to{" "}
        <Link to="/exporter/orders/new" className="text-primary hover:underline">
          New order
        </Link>{" "}
        — it picks from this list.
      </p>
    </div>
  );
}

/**
 * Model picker — selector cluster rendered above the chat input.
 *
 * Shows the latest models from preferred families, then groups the rest by provider.
 * When the selected explicit model exposes variants, a second selector appears
 * for the model's thinking/reasoning level.
 */

import { createEffect, createMemo, For, Show } from "solid-js";
import { isStreaming } from "../../app/navigation";
import { Select } from "../../ui/Select";
import {
  defaultModelData,
  formatVariantLabel,
  modelData,
  providerData,
} from "./model-utils";
import {
  selectedModel,
  selectedModelKey,
  selectedModelVariant,
  setSelectedModelKey,
  setSelectedModelVariant,
} from "./preferences";

const preferredFamilies = ["claude-opus", "gpt-sol", "gpt-luna"];

export function ModelPicker(props: { fullWidth?: boolean }) {
  const connectedProviders = createMemo(() => {
    return (providerData() ?? [])
      .filter((provider) => provider.activation !== "disabled")
      .map((provider) => ({
        ...provider,
        models: (modelData() ?? []).filter(
          (model) => model.providerID === provider.id && model.enabled,
        ),
      }))
      .filter((provider) => provider.models.length > 0)
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  const modelGroups = createMemo(() => {
    const models = connectedProviders().flatMap((provider) => provider.models);
    const latest = preferredFamilies.flatMap((family) =>
      models
        .filter((model) => model.family === family)
        .sort(
          (a, b) =>
            b.time.released - a.time.released ||
            b.id.localeCompare(a.id, undefined, { numeric: true }),
        )
        .slice(0, 1),
    );
    const preferred = new Set(latest);
    return [
      { label: "Latest models", models: latest },
      ...connectedProviders().map((provider) => ({
        label: provider.name,
        models: provider.models
          .filter((model) => !preferred.has(model))
          .sort((a, b) => a.name.localeCompare(b.name)),
      })),
    ].filter((group) => group.models.length > 0);
  });

  const activeModel = createMemo(() => {
    const model = selectedModel();
    if (!model) return undefined;

    const provider = connectedProviders().find(
      (entry) => entry.id === model.providerID,
    );
    return provider?.models.find((entry) => entry.id === model.id);
  });

  const variantEntries = createMemo(() => {
    const model = activeModel();
    if (!model?.variants) return [];

    return [...model.variants]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((variant) => ({
        id: variant.id,
        label: formatVariantLabel(variant.id),
      }));
  });

  const showVariantPicker = createMemo(() => {
    return variantEntries().length > 0;
  });

  createEffect(() => {
    if (modelData.loading || providerData.loading || defaultModelData.loading)
      return;
    const variants = variantEntries();
    const current = selectedModelVariant();

    if (variants.length === 0) {
      if (current) setSelectedModelVariant("");
      return;
    }

    if (!current) return;
    if (variants.some((variant) => variant.id === current)) return;
    setSelectedModelVariant("");
  });

  return (
    <Show when={connectedProviders().length > 0}>
      <div
        class="flex min-w-0"
        classList={{
          "w-full": props.fullWidth,
          "min-w-[min(100%,22rem)] flex-[1_1_22rem] justify-end":
            !props.fullWidth,
        }}
      >
        <div
          class="inline-flex max-w-full items-stretch overflow-hidden rounded-xl border border-border bg-glass backdrop-blur-md"
          classList={{ "w-full": props.fullWidth }}
        >
          <Select
            variant="ghost"
            density="compact"
            mono
            aria-label="Model"
            class="model-select flex-1"
            value={selectedModelKey()}
            onChange={(e) => setSelectedModelKey(e.currentTarget.value)}
            disabled={isStreaming()}
          >
            <option value="">
              Default model
              {defaultModelData() ? ` (${defaultModelData()?.name})` : ""}
            </option>
            <For each={modelGroups()}>
              {(group) => (
                <optgroup label={group.label}>
                  <For each={group.models}>
                    {(model) => (
                      <option value={`${model.providerID}/${model.id}`}>
                        {model.name}
                      </option>
                    )}
                  </For>
                </optgroup>
              )}
            </For>
          </Select>

          <Show when={showVariantPicker()}>
            <Select
              variant="ghost"
              density="compact"
              mono
              aria-label="Thinking level"
              class="model-select model-variant-select max-w-40 flex-[0_1_10rem] shadow-[-1px_0_0_var(--color-border)]"
              value={selectedModelVariant()}
              onChange={(e) => setSelectedModelVariant(e.currentTarget.value)}
              disabled={isStreaming()}
            >
              <option value="">Default thinking</option>
              <For each={variantEntries()}>
                {(variant) => (
                  <option value={variant.id}>{variant.label}</option>
                )}
              </For>
            </Select>
          </Show>
        </div>
      </div>
    </Show>
  );
}

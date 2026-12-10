<template>
  <Teleport to="body">
    <Transition name="modal-pop">
      <div
        v-if="ledger.recordModalOpen"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-record-title"
        @click.self="ledger.closeRecordModal()"
      >
        <div class="modal-card" :class="modalToneClass">
          <div class="modal-header">
            <div class="modal-header__title">
              <h2 id="quick-record-title">{{ editingCalibration ? "编辑校准明细" : ledger.recordPreset?.editId ? "编辑流水" : "记一笔" }}</h2>
              <span class="modal-header__book">{{ ledger.recordPreset?.book || ledger.currentBook }}</span>
            </div>
            <div class="modal-header__actions">
              <div class="shortcut-wrap" ref="shortcutWrapRef">
                <button
                  type="button"
                  class="icon-help"
                  :class="{ 'is-open': shortcutHelpOpen }"
                  aria-label="查看快捷键"
                  :aria-expanded="shortcutHelpOpen"
                  title="快捷键说明"
                  @click="toggleShortcutHelp"
                >
                  ?
                </button>
                <Transition name="picker-pop">
                  <div v-if="shortcutHelpOpen" class="shortcut-popover" role="tooltip">
                    <div class="shortcut-popover__title">快捷操作</div>
                    <div class="shortcut-popover__row"><span>切换类型</span><span class="shortcut-keys"><kbd>Alt</kbd>+<kbd>1~4</kbd></span></div>
                    <div class="shortcut-popover__row"><span>数字小键盘</span><span class="shortcut-keys"><kbd>Alt</kbd>+<kbd>K</kbd></span></div>
                    <div class="shortcut-popover__row"><span>选择日期</span><span class="shortcut-keys"><kbd>Alt</kbd>+<kbd>D</kbd></span></div>
                    <div class="shortcut-popover__row"><span>保存账单</span><span class="shortcut-keys"><kbd>{{ isMac ? "⌘" : "Ctrl" }}</kbd>+<kbd>Enter</kbd></span></div>
                    <div class="shortcut-popover__row"><span>关闭弹窗</span><span class="shortcut-keys"><kbd>Esc</kbd></span></div>
                  </div>
                </Transition>
              </div>
              <button
                type="button"
                class="icon-close"
                aria-label="关闭弹窗"
                @click="ledger.closeRecordModal()"
              >
                <Close theme="outline" size="15" :stroke-width="3.2" />
              </button>
            </div>
          </div>

          <form class="modal-form" @submit.prevent="submitRecord">
            <!-- 收支类型切换 -->
            <div class="type-tabs" role="tablist" aria-label="交易类型">
              <button
                v-for="(tab, tabIdx) in typeOptions"
                :key="tab.value"
                :ref="(el) => setTypeTabRef(el, tabIdx)"
                type="button"
                role="tab"
                class="type-tab"
                :disabled="editingCalibration"
                :class="[`type-tab--${tab.tone}`, { 'is-active': form.type === tab.value }]"
                :aria-selected="form.type === tab.value"
                :title="`${tab.label}（快捷键 Alt+${tabIdx + 1}）`"
                @click="selectType(tab.value)"
                @keydown="handleTypeTabKeydown($event, tabIdx)"
              >
                {{ tab.label }}
              </button>
            </div>

            <!-- 金额输入区（数字颜色严格保持：支出#E8807B / 收入#6CDFB7 / 转账#6D59FE / 还款#4CA4FF） -->
            <div class="amount-box" :class="amountBoxClass">
              <div class="amount-box__head">
                <span class="amount-box__label">{{ amountBoxLabel }}</span>
                <div class="amount-box__tools">
                  <button
                    v-if="form.type === 3 && selectedDebtMeta && selectedDebtMeta.balance > 0"
                    type="button"
                    class="payoff-chip tnum"
                    @click.prevent="fillDebtPayoff"
                  >
                    还清欠款 {{ ledger.formatCurrency(selectedDebtMeta.balance, selectedDebtMeta.currency, { bypassPrivacy: true }) }}
                  </button>

                  <button
                    v-if="!editingCalibration"
                    type="button"
                    class="keypad-toggle-btn"
                    :class="{ 'is-active': keypadOpen }"
                    :aria-expanded="keypadOpen"
                    aria-label="切换内置计算器数字键盘"
                    title="内置计算器小键盘（快捷键 Alt+K）"
                    @mousedown.prevent
                    @click="toggleKeypad"
                  >
                    <Calculator theme="outline" size="12" :stroke-width="3.2" />
                    <span>小键盘</span>
                  </button>

                  <!-- 定制清瓷币种切换下拉 -->
                  <div v-if="!transferPair && form.type !== 2" class="currency-pill-wrap" ref="currencyWrapRef">
                    <button
                      ref="currencyTriggerRef"
                      type="button"
                      class="currency-pill tnum"
                      :class="{ 'is-open': currencyMenuOpen }"
                      :aria-expanded="currencyMenuOpen"
                      aria-haspopup="listbox"
                      aria-label="切换交易货币类型"
                      :disabled="editingCalibration"
                      @click="toggleCurrencyMenu"
                      @keydown.down.prevent="openCurrencyMenuByKey"
                      @keydown.up.prevent="openCurrencyMenuByKey"
                    >
                      <span class="currency-pill__code">{{ form.currency }}</span>
                      <span v-if="form.currency === ledger.baseCurrency" class="currency-pill__tag">主货币</span>
                      <Down
                        theme="outline"
                        size="11"
                        :stroke-width="3.2"
                        class="currency-pill__chevron"
                        :class="{ 'is-rotated': currencyMenuOpen }"
                      />
                    </button>

                    <Transition name="picker-pop">
                      <div
                        v-if="currencyMenuOpen"
                        ref="currencyPopoverRef"
                        class="currency-popover"
                        role="listbox"
                        aria-label="选择交易货币"
                      >
                        <button
                          v-for="(item, itemIdx) in ledger.exchangeRates"
                          :key="item.code"
                          type="button"
                          role="option"
                          class="currency-option"
                          :class="{
                            'is-selected': form.currency === item.code,
                            'is-highlighted': currencyActiveIdx === itemIdx,
                          }"
                          :aria-selected="form.currency === item.code"
                          @mouseenter="currencyActiveIdx = itemIdx"
                          @click="pickCurrency(item.code)"
                        >
                          <span class="currency-option__left">
                            <span class="currency-option__symbol tnum">{{ item.symbol }}</span>
                            <span class="currency-option__info">
                              <span class="currency-option__title">
                                {{ item.code }} · {{ item.name }}
                                <span v-if="item.code === ledger.baseCurrency" class="currency-option__base">主</span>
                              </span>
                              <span class="currency-option__sub tnum">
                                <template v-if="item.code === ledger.baseCurrency">当前默认主货币</template>
                                <template v-else>
                                  1 {{ item.code }} = {{ ledger.convertAmount(1, item.code, ledger.baseCurrency) }} {{ ledger.baseCurrency }}
                                </template>
                              </span>
                            </span>
                          </span>
                          <Check
                            v-if="form.currency === item.code"
                            theme="outline"
                            size="13"
                            :stroke-width="3.5"
                            class="account-option__check"
                          />
                        </button>
                      </div>
                    </Transition>
                  </div>
                </div>
              </div>

              <label class="amount-box__input-row">
                <span class="amount-box__currency tnum">{{ amountSymbol }}</span>
                <input
                  ref="amountInputRef"
                  v-model="form.amountText"
                  type="text"
                  :inputmode="keypadOpen ? 'none' : 'decimal'"
                  autocomplete="off"
                  :required="!legacyTransferWithoutAmount"
                  :readonly="editingCalibration"
                  placeholder="0.00（支持 38+12 算式）"
                  class="amount-box__input tnum"
                  @blur="settleAmountExpression"
                  @keydown="handleAmountKeydown"
                />
                <span
                  v-if="amountEval.hasOperator && amountEval.valid"
                  class="amount-box__calc-chip tnum"
                  title="点击或按 = 填入计算结果"
                  @mousedown.prevent
                  @click.prevent="settleAmountExpression"
                >
                  = {{ amountEval.value.toFixed(2) }}
                </span>
              </label>

              <div class="amount-box__meta tnum">
                <template v-if="transferPair">
                  <label class="amount-box__rate">
                    <span>1 {{ transferPair.fromCurrency }} =</span>
                    <input
                      :value="transferRateText"
                      type="number"
                      inputmode="decimal"
                      step="any"
                      placeholder="手填汇率"
                      :aria-label="`转账汇率，1 ${transferPair.fromCurrency} 兑换多少 ${transferPair.toCurrency}`"
                      class="amount-box__rate-input tnum"
                      @input="customTransferRate = ($event.target as HTMLInputElement).value"
                    />
                    <span>{{ transferPair.toCurrency }}</span>
                  </label>
                  <span class="amount-box__converted" aria-live="polite">到账 <span class="transfer-credit-amount">{{ transferReceivedText }}</span></span>
                </template>
                <span v-else-if="form.type === 2">同币种转账，直接从转出账户扣款</span>
                <span v-else-if="form.type === 3">按还款金额币种记账，其他币种账户按当前汇率折算</span>
                <span v-else-if="form.currency === entryCurrency">以 {{ entryCurrency }} 直接入账</span>
                <template v-else>
                  <label class="amount-box__rate">
                    <span>1 {{ form.currency }} =</span>
                    <input
                      :value="rateText"
                      type="number"
                      inputmode="decimal"
                      step="any"
                      placeholder="汇率"
                      :aria-label="`入账汇率，1 ${form.currency} 兑换多少 ${entryCurrency}`"
                      class="amount-box__rate-input tnum"
                      :readonly="editingCalibration"
                      @input="customRateText = ($event.target as HTMLInputElement).value"
                    />
                    <span>{{ entryCurrency }}</span>
                  </label>
                  <span class="amount-box__converted" aria-live="polite">折合 {{ convertedPreviewText }}</span>
                </template>
              </div>

              <Transition name="keypad-slide">
                <AmountKeypad
                  v-if="keypadOpen && !editingCalibration"
                  :has-operator="amountEval.hasOperator"
                  :can-confirm="amountEval.valid || legacyTransferWithoutAmount"
                  :saving="ledger.savingWallet || ledger.resettingWallet"
                  @input="handleKeypadInput"
                  @backspace="handleKeypadBackspace"
                  @clear="handleKeypadClear"
                  @evaluate="settleAmountExpression"
                  @confirm="submitRecord"
                />
              </Transition>
            </div>

            <p v-if="legacyTransferWithoutAmount" class="record-legacy-note">
              旧流水缺少可用汇率，可直接保存备注等信息；旧流水未参与余额计算，修改金额不会改动账户余额。如需计入余额，请删除后重新记一笔。
            </p>

            <!-- 动态业务区（锁定最小高度，切换 Tab 时卡片高度保持稳定） -->
            <div class="tab-stage">
              <!-- 转账专属：转出账户 ⇄ 转入账户 -->
              <div v-if="form.type === 2" class="transfer-flow">
              <div class="field-group account-picker-wrap" ref="fromWrapRef">
                <span class="field-label">转出账户</span>
                <button
                  ref="fromTriggerRef"
                  type="button"
                  class="account-trigger"
                  :class="{ 'is-open': activeAccountMenu === 'from' }"
                  :aria-expanded="activeAccountMenu === 'from'"
                  aria-haspopup="listbox"
                  @click="toggleAccountMenu('from')"
                  @keydown.down.prevent="openAccountMenuByKey('from')"
                  @keydown.up.prevent="openAccountMenuByKey('from')"
                >
                  <span class="account-trigger__main">
                    <AccountIcon v-if="fromAccountMeta" class="account-mini-svg" :icon="fromAccountMeta.path" />
                    <span class="account-trigger__name">{{ form.account || "选择账户" }}</span>
                  </span>
                  <Down
                    theme="outline"
                    size="13"
                    :stroke-width="3.2"
                    class="select-chevron"
                    :class="{ 'is-rotated': activeAccountMenu === 'from' }"
                    aria-hidden="true"
                  />
                </button>

                <Transition name="picker-pop">
                  <div v-if="activeAccountMenu === 'from'" ref="accountPopoverRef" class="account-popover" role="listbox" aria-label="选择转出账户">
                    <div
                      v-for="group in groupedTransferAccounts"
                      :key="group.category"
                      class="account-popover__group"
                    >
                      <div class="account-popover__group-title">{{ group.category }}</div>
                      <button
                        v-for="acc in group.items"
                        :key="acc.id"
                        type="button"
                        role="option"
                        class="account-option"
                        :class="{
                          'is-selected': form.account === acc.name,
                          'is-highlighted': activeAccountHighlightedName === acc.name,
                        }"
                        :aria-selected="form.account === acc.name"
                        @mouseenter="highlightAccountByName(acc.name)"
                        @click="pickTransferAccount('from', acc.name)"
                      >
                        <span class="account-option__left">
                          <span class="account-option__icon">
                            <AccountIcon class="account-mini-svg" :icon="acc.path" />
                          </span>
                          <span class="account-option__info">
                            <span class="account-option__name">{{ acc.name }}</span>
                            <span class="account-option__remark tnum">{{ acc.remark }} · {{ acc.currency }}</span>
                          </span>
                        </span>
                        <Check
                          v-if="form.account === acc.name"
                          theme="outline"
                          size="14"
                          :stroke-width="3.5"
                          class="account-option__check"
                        />
                      </button>
                    </div>
                  </div>
                </Transition>
              </div>

              <button
                type="button"
                class="swap-btn"
                title="交换转出与转入账户"
                aria-label="交换转出与转入账户"
                @click="swapTransferAccounts"
              >
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M4 7.5h11.5m0 0L12.5 4.5M15.5 7.5l-3 3M16 12.5H4.5m0 0l3-3M4.5 12.5l3 3"
                    stroke="currentColor"
                    stroke-width="1.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </button>

              <div class="field-group account-picker-wrap" ref="toWrapRef">
                <span class="field-label">转入账户</span>
                <button
                  ref="toTriggerRef"
                  type="button"
                  class="account-trigger"
                  :class="{ 'is-open': activeAccountMenu === 'to' }"
                  :aria-expanded="activeAccountMenu === 'to'"
                  aria-haspopup="listbox"
                  @click="toggleAccountMenu('to')"
                  @keydown.down.prevent="openAccountMenuByKey('to')"
                  @keydown.up.prevent="openAccountMenuByKey('to')"
                >
                  <span class="account-trigger__main">
                    <AccountIcon v-if="toAccountMeta" class="account-mini-svg" :icon="toAccountMeta.path" />
                    <span class="account-trigger__name">{{ form.toAccount }}</span>
                  </span>
                  <Down
                    theme="outline"
                    size="13"
                    :stroke-width="3.2"
                    class="select-chevron"
                    :class="{ 'is-rotated': activeAccountMenu === 'to' }"
                    aria-hidden="true"
                  />
                </button>

                <Transition name="picker-pop">
                  <div v-if="activeAccountMenu === 'to'" ref="accountPopoverRef" class="account-popover account-popover--right" role="listbox" aria-label="选择转入账户">
                    <div
                      v-for="group in groupedTransferAccounts"
                      :key="group.category"
                      class="account-popover__group"
                    >
                      <div class="account-popover__group-title">{{ group.category }}</div>
                      <button
                        v-for="acc in group.items"
                        :key="acc.id"
                        type="button"
                        role="option"
                        class="account-option"
                        :class="{
                          'is-selected': form.toAccount === acc.name,
                          'is-highlighted': activeAccountHighlightedName === acc.name,
                        }"
                        :aria-selected="form.toAccount === acc.name"
                        @mouseenter="highlightAccountByName(acc.name)"
                        @click="pickTransferAccount('to', acc.name)"
                      >
                        <span class="account-option__left">
                          <span class="account-option__icon">
                            <AccountIcon class="account-mini-svg" :icon="acc.path" />
                          </span>
                          <span class="account-option__info">
                            <span class="account-option__name">{{ acc.name }}</span>
                            <span class="account-option__remark tnum">{{ acc.remark }} · {{ acc.currency }}</span>
                          </span>
                        </span>
                        <Check
                          v-if="form.toAccount === acc.name"
                          theme="outline"
                          size="14"
                          :stroke-width="3.5"
                          class="account-option__check"
                        />
                      </button>
                    </div>
                  </div>
                </Transition>
              </div>
            </div>

            <!-- 还款专属：付款账户 → 待还欠款账户 -->
            <div v-else-if="form.type === 3" class="transfer-flow">
              <div class="field-group account-picker-wrap" ref="payFromWrapRef">
                <span class="field-label">付款账户</span>
                <button
                  ref="payFromTriggerRef"
                  type="button"
                  class="account-trigger"
                  :class="{ 'is-open': activeAccountMenu === 'payFrom' }"
                  :aria-expanded="activeAccountMenu === 'payFrom'"
                  aria-haspopup="listbox"
                  @click="toggleAccountMenu('payFrom')"
                  @keydown.down.prevent="openAccountMenuByKey('payFrom')"
                  @keydown.up.prevent="openAccountMenuByKey('payFrom')"
                >
                  <span class="account-trigger__main">
                    <AccountIcon v-if="fromAccountMeta" class="account-mini-svg" :icon="fromAccountMeta.path" />
                    <span class="account-trigger__name">{{ form.account || "选择账户" }}</span>
                  </span>
                  <Down
                    theme="outline"
                    size="13"
                    :stroke-width="3.2"
                    class="select-chevron"
                    :class="{ 'is-rotated': activeAccountMenu === 'payFrom' }"
                    aria-hidden="true"
                  />
                </button>

                <Transition name="picker-pop">
                  <div v-if="activeAccountMenu === 'payFrom'" ref="accountPopoverRef" class="account-popover" role="listbox" aria-label="选择付款账户">
                    <div
                      v-for="group in groupedAssetAccounts"
                      :key="group.category"
                      class="account-popover__group"
                    >
                      <div class="account-popover__group-title">{{ group.category }}</div>
                      <button
                        v-for="acc in group.items"
                        :key="acc.id"
                        type="button"
                        role="option"
                        class="account-option"
                        :class="{
                          'is-selected': form.account === acc.name,
                          'is-highlighted': activeAccountHighlightedName === acc.name,
                        }"
                        :aria-selected="form.account === acc.name"
                        @mouseenter="highlightAccountByName(acc.name)"
                        @click="pickPayFromAccount(acc.name)"
                      >
                        <span class="account-option__left">
                          <span class="account-option__icon">
                            <AccountIcon class="account-mini-svg" :icon="acc.path" />
                          </span>
                          <span class="account-option__info">
                            <span class="account-option__name">{{ acc.name }}</span>
                            <span class="account-option__remark tnum">{{ acc.remark }} · {{ acc.currency }}</span>
                          </span>
                        </span>
                        <Check
                          v-if="form.account === acc.name"
                          theme="outline"
                          size="14"
                          :stroke-width="3.5"
                          class="account-option__check"
                        />
                      </button>
                    </div>
                  </div>
                </Transition>
              </div>

              <span class="flow-arrow" aria-hidden="true">
                <svg viewBox="0 0 20 20" fill="none">
                  <path
                    d="M4.5 10h11m0 0-3.5-3.5M15.5 10 12 13.5"
                    stroke="currentColor"
                    stroke-width="1.7"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </span>

              <div class="field-group account-picker-wrap" ref="debtWrapRef">
                <span class="field-label">偿还欠款</span>
                <button
                  ref="debtTriggerRef"
                  type="button"
                  class="account-trigger"
                  :class="{ 'is-open': activeAccountMenu === 'debt' }"
                  :aria-expanded="activeAccountMenu === 'debt'"
                  aria-haspopup="listbox"
                  @click="toggleAccountMenu('debt')"
                  @keydown.down.prevent="openAccountMenuByKey('debt')"
                  @keydown.up.prevent="openAccountMenuByKey('debt')"
                >
                  <span class="account-trigger__main">
                    <AccountIcon v-if="selectedDebtMeta" class="account-mini-svg" :icon="selectedDebtMeta.path" />
                    <span class="account-trigger__name">{{ form.debtAccount }}</span>
                  </span>
                  <Down
                    theme="outline"
                    size="13"
                    :stroke-width="3.2"
                    class="select-chevron"
                    :class="{ 'is-rotated': activeAccountMenu === 'debt' }"
                    aria-hidden="true"
                  />
                </button>

                <Transition name="picker-pop">
                  <div v-if="activeAccountMenu === 'debt'" ref="accountPopoverRef" class="account-popover account-popover--right" role="listbox" aria-label="选择偿还欠款账户">
                    <div
                      v-for="group in groupedDebtAccounts"
                      :key="group.category"
                      class="account-popover__group"
                    >
                      <div class="account-popover__group-title">{{ group.category }}</div>
                      <button
                        v-for="debt in group.items"
                        :key="debt.id"
                        type="button"
                        role="option"
                        class="account-option"
                        :class="{
                          'is-selected': form.debtAccount === debt.name,
                          'is-highlighted': activeAccountHighlightedName === debt.name,
                        }"
                        :aria-selected="form.debtAccount === debt.name"
                        @mouseenter="highlightAccountByName(debt.name)"
                        @click="pickDebtAccount(debt.name)"
                      >
                        <span class="account-option__left">
                          <span class="account-option__icon">
                            <AccountIcon class="account-mini-svg" :icon="debt.path" />
                          </span>
                          <span class="account-option__info">
                            <span class="account-option__name">{{ debt.name }}</span>
                            <span class="account-option__remark tnum">
                              {{
                                debt.balance > 0
                                  ? `待还 ${ledger.formatCurrency(debt.balance, debt.currency, { bypassPrivacy: true })}`
                                  : `${debt.remark} · ${debt.currency}`
                              }}
                            </span>
                          </span>
                        </span>
                        <Check
                          v-if="form.debtAccount === debt.name"
                          theme="outline"
                          size="14"
                          :stroke-width="3.5"
                          class="account-option__check"
                        />
                      </button>
                    </div>
                  </div>
                </Transition>
              </div>
            </div>

            <!-- 支出 / 收入：一级分类与二级分类选择 -->
            <div v-else class="category-stage">
              <div class="field-group">
                <span class="field-label">一级分类</span>
                <div class="category-grid">
                  <button
                    v-for="(cat, catIdx) in filteredCategories"
                    :key="cat.name"
                    :ref="(el) => setCategoryChipRef(el, catIdx)"
                    type="button"
                    class="cat-chip"
                    :class="{ 'is-active': form.category === cat.name }"
                    @click="selectCategory(cat)"
                    @keydown="handleCategoryKeydown($event, catIdx)"
                  >
                    <CategoryIcon
                      :icon="cat.icon"
                      :tone="form.type === 0 ? 'expense' : 'income'"
                      :size="16"
                    />
                    <span>{{ cat.name }}</span>
                  </button>
                </div>
              </div>

              <div v-if="activeSubCategories.length" class="field-group">
                <span class="field-label">二级分类</span>
                <div class="subcat-row">
                  <button
                    v-for="(sub, subIdx) in activeSubCategories"
                    :key="sub.name"
                    :ref="(el) => setSubCatPillRef(el, subIdx)"
                    type="button"
                    class="subcat-pill"
                    :class="{ 'is-active': form.subCategory === sub.name }"
                    @click="selectSubCategory(sub)"
                    @keydown="handleSubCategoryKeydown($event, subIdx)"
                  >
                    <CategoryIcon
                      :icon="sub.icon"
                      :tone="form.type === 0 ? 'expense' : 'income'"
                      :size="14"
                    />
                    <span>{{ sub.name }}</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- 名称与账户（转账/还款模式名称独占一行，账户已由上方流向选择） -->
            <div class="field-row" :class="{ 'field-row--single': isFlowMode }">
              <label class="field-group">
                <span class="field-label">账单名称</span>
                <input
                  ref="nameInputRef"
                  v-model.trim="form.name"
                  type="text"
                  maxlength="200"
                  :required="!isFlowMode"
                  :placeholder="namePlaceholder"
                  class="text-input"
                />
              </label>

              <div v-if="!isFlowMode" class="field-group account-picker-wrap" ref="singleWrapRef">
                <span class="field-label">账户</span>
                <button
                  ref="singleTriggerRef"
                  type="button"
                  class="account-trigger"
                  :class="{ 'is-open': activeAccountMenu === 'single' }"
                  :aria-expanded="activeAccountMenu === 'single'"
                  aria-haspopup="listbox"
                  :disabled="editingCalibration"
                  @click="toggleAccountMenu('single')"
                  @keydown.down.prevent="openAccountMenuByKey('single')"
                  @keydown.up.prevent="openAccountMenuByKey('single')"
                >
                  <span class="account-trigger__main">
                    <AccountIcon v-if="fromAccountMeta" class="account-mini-svg" :icon="fromAccountMeta.path" />
                    <span class="account-trigger__name">{{ form.account || "选择账户" }}</span>
                  </span>
                  <Down
                    theme="outline"
                    size="13"
                    :stroke-width="3.2"
                    class="select-chevron"
                    :class="{ 'is-rotated': activeAccountMenu === 'single' }"
                    aria-hidden="true"
                  />
                </button>

                <Transition name="picker-pop">
                  <div
                    v-if="activeAccountMenu === 'single'"
                    ref="accountPopoverRef"
                    class="account-popover account-popover--up account-popover--right"
                    role="listbox"
                    aria-label="选择账户"
                  >
                    <div
                      v-for="group in groupedSingleAccounts"
                      :key="group.category"
                      class="account-popover__group"
                    >
                      <div class="account-popover__group-title">{{ group.category }}</div>
                      <button
                        v-for="acc in group.items"
                        :key="acc.id"
                        type="button"
                        role="option"
                        class="account-option"
                        :class="{
                          'is-selected': form.account === acc.name,
                          'is-highlighted': activeAccountHighlightedName === acc.name,
                        }"
                        :aria-selected="form.account === acc.name"
                        @mouseenter="highlightAccountByName(acc.name)"
                        @click="pickSingleAccount(acc.name)"
                      >
                        <span class="account-option__left">
                          <span class="account-option__icon">
                            <AccountIcon class="account-mini-svg" :icon="acc.path" />
                          </span>
                          <span class="account-option__info">
                            <span class="account-option__name">{{ acc.name }}</span>
                            <span class="account-option__remark tnum">{{ acc.remark }} · {{ acc.currency }}</span>
                          </span>
                        </span>
                        <Check
                          v-if="form.account === acc.name"
                          theme="outline"
                          size="14"
                          :stroke-width="3.5"
                          class="account-option__check"
                        />
                      </button>
                    </div>
                  </div>
                </Transition>
              </div>
            </div>
            </div>

            <!-- 日期与备注 -->
            <div class="field-row">
              <div class="field-group date-picker-wrap" ref="dateWrapRef">
                <span class="field-label">日期</span>
                <button
                  ref="dateTriggerRef"
                  type="button"
                  class="date-trigger tnum"
                  :class="{ 'is-open': datePickerOpen }"
                  :aria-expanded="datePickerOpen"
                  :disabled="editingCalibration"
                  title="选择日期（快捷键 Alt+D）"
                  @click="toggleDatePicker"
                  @keydown.down.prevent="openDatePickerByKey"
                  @keydown.up.prevent="openDatePickerByKey"
                >
                  <span class="date-trigger__text">
                    {{ formattedDisplayDate }}
                    <span v-if="form.date === TODAY_STR" class="date-tag">今天</span>
                  </span>
                  <CalendarThree theme="outline" size="15" :stroke-width="3" class="date-trigger__icon" />
                </button>

                <!-- 定制瓷白弹出日历 -->
                <Transition name="picker-pop">
                  <div v-if="datePickerOpen" class="date-popover" role="dialog" aria-label="选择交易日期">
                    <div class="dp-head">
                      <button type="button" class="dp-nav" aria-label="上个月" @click="shiftPickerMonth(-1)">
                        <Left theme="outline" size="13" :stroke-width="3.2" />
                      </button>
                      <span class="dp-title tnum">{{ pickerYear }} 年 {{ pickerMonth }} 月</span>
                      <button type="button" class="dp-nav" aria-label="下个月" @click="shiftPickerMonth(1)">
                        <Right theme="outline" size="13" :stroke-width="3.2" />
                      </button>
                    </div>

                    <div class="dp-weekdays" aria-hidden="true">
                      <span v-for="w in weekdays" :key="w">{{ w }}</span>
                    </div>

                    <div class="dp-grid">
                      <button
                        v-for="cell in pickerCells"
                        :key="cell.dateStr"
                        type="button"
                        class="dp-cell tnum"
                        :class="{
                          'is-outside': !cell.inMonth,
                          'is-today': cell.isToday,
                          'is-selected': form.date === cell.dateStr,
                          'is-focused': dateCursorStr === cell.dateStr && form.date !== cell.dateStr,
                        }"
                        @focus="dateCursorStr = cell.dateStr"
                        @mouseenter="dateCursorStr = cell.dateStr"
                        @click="pickDate(cell.dateStr)"
                      >
                        {{ cell.day }}
                      </button>
                    </div>

                    <div class="dp-footer">
                      <button type="button" class="dp-quick" @click="pickRelativeDay(-2)">前天</button>
                      <button type="button" class="dp-quick" @click="pickRelativeDay(-1)">昨天</button>
                      <button
                        type="button"
                        class="dp-quick dp-quick--today"
                        @click="pickRelativeDay(0)"
                      >
                        今天
                      </button>
                    </div>
                  </div>
                </Transition>
              </div>

              <label class="field-group">
                <span class="field-label">备注</span>
                <input
                  v-model.trim="form.remark"
                  type="text"
                  maxlength="40"
                  :placeholder="remarkPlaceholder"
                  class="text-input"
                />
              </label>
            </div>

            <!-- 收敛式辅助属性栏：待报销 / 不计入统计 / 标签按需展开 -->
            <div v-if="(!isFlowMode && !editingCalibration) || ledger.tags.length" class="extra-options-block">
              <div class="extra-options-bar">
                <div v-if="!isFlowMode && !editingCalibration" class="flag-group">
                  <label
                    v-if="form.type === 0"
                    class="flag-pill"
                    :class="{ 'is-checked': form.reimbursable }"
                    title="入账至支出明细并同步到报销管理"
                  >
                    <input v-model="form.reimbursable" type="checkbox" />
                    <span>待报销</span>
                  </label>
                  <label
                    class="flag-pill"
                    :class="{ 'is-checked': form.excludeFromReports }"
                    title="保留余额变动，不计入月报与预算"
                  >
                    <input v-model="form.excludeFromReports" type="checkbox" />
                    <span>不计入统计</span>
                  </label>
                </div>

                <button
                  v-if="ledger.tags.length"
                  type="button"
                  class="tags-toggle-btn"
                  :class="{ 'is-open': tagsDrawerOpen, 'has-tags': form.tags.length > 0 }"
                  :aria-expanded="tagsDrawerOpen"
                  @click="tagsDrawerOpen = !tagsDrawerOpen"
                >
                  <span>标签</span>
                  <span v-if="form.tags.length" class="tags-toggle-badge tnum">{{ form.tags.length }}</span>
                  <Down
                    theme="outline"
                    size="11"
                    :stroke-width="3.2"
                    class="tags-toggle-chevron"
                    :class="{ 'is-rotated': tagsDrawerOpen }"
                  />
                </button>
              </div>

              <div v-if="ledger.tags.length && tagsDrawerOpen" class="tag-picker-drawer">
                <div class="tag-picker-list" role="group" aria-label="选择通用标签">
                  <button
                    v-for="tag in ledger.tags"
                    :key="tag.id"
                    type="button"
                    class="tag-pill"
                    :class="{ 'is-active': form.tags.includes(tag.name) }"
                    :style="{ '--tag-color': tag.color }"
                    :aria-pressed="form.tags.includes(tag.name)"
                    @click="toggleTag(tag.name)"
                  >
                    <span class="tag-pill__dot" />
                    <span>{{ tag.name }}</span>
                  </button>
                  <button
                    v-if="form.tags.length"
                    type="button"
                    class="tag-clear-btn"
                    @click="form.tags = []"
                  >
                    清空
                  </button>
                </div>
              </div>
            </div>

            <p v-if="editingTransaction && !editingTransaction.balanceEffects" class="record-legacy-note">
              这笔旧流水未参与账户余额计算，编辑或删除不会改动余额。如需修正账户余额，请使用「余额校准」；如需计入余额，请删除后重新记一笔。
            </p>
            <p v-if="templateSavedNotice" class="record-template-notice" role="status">{{ templateSavedNotice }}</p>
            <p v-if="submitError" class="record-submit-error" role="alert">{{ submitError }}</p>
            <div class="modal-footer">
              <button
                v-if="!editingCalibration"
                type="button"
                class="btn-template"
                @click="saveAsTemplate"
              >
                存为模板
              </button>
              <button type="button" class="btn-secondary" @click="ledger.closeRecordModal()">
                取消
              </button>
              <button type="submit" class="btn-submit" :disabled="ledger.savingWallet || ledger.resettingWallet">
                {{ ledger.savingWallet ? "正在保存…" : "保存账单" }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import AccountIcon from "@/components/wallet/AccountIcon.vue";
import AmountKeypad from "@/components/layout/AmountKeypad.vue";
import { walletToday } from "@/utils/walletDate";
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import { Calculator, Close, CalendarThree, Left, Right, Down, Check } from "@icon-park/vue-next";
import CategoryIcon from "@/components/wallet/CategoryIcon.vue";
import { convertToAccountCents, currencyUnitCents, toAccountCents, transferCreditCents, type TransferExchange } from "../../../server/src/walletMoney";
import { evaluateAmountExpression } from "@/utils/mathExpression";
import {
  categoryMetaList,
  useLedgerStore,
  type CurrencyCode,
  type RecordType,
  type SubCategoryMeta,
} from "@/store/ledger";

const ledger = useLedgerStore();
const TODAY_STR = walletToday();
const [todayYear, todayMonth] = TODAY_STR.split("-").map(Number);
const weekdays = ["一", "二", "三", "四", "五", "六", "日"];
const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
const KEYPAD_STORAGE_KEY = "hutao-quick-record-keypad";

function loadKeypadPreference(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const saved = window.localStorage.getItem(KEYPAD_STORAGE_KEY);
    if (saved === "open") return true;
    if (saved === "closed") return false;
  } catch {
    // 忽略存储读取异常
  }
  return window.innerWidth <= 640;
}

const keypadOpen = ref<boolean>(loadKeypadPreference());
const tagsDrawerOpen = ref(false);
const shortcutHelpOpen = ref(false);
const shortcutWrapRef = ref<HTMLElement | null>(null);
const amountInputRef = ref<HTMLInputElement | null>(null);
const nameInputRef = ref<HTMLInputElement | null>(null);
const currencyTriggerRef = ref<HTMLButtonElement | null>(null);
const currencyPopoverRef = ref<HTMLElement | null>(null);
const accountPopoverRef = ref<HTMLElement | null>(null);
const dateTriggerRef = ref<HTMLButtonElement | null>(null);
const singleTriggerRef = ref<HTMLButtonElement | null>(null);
const fromTriggerRef = ref<HTMLButtonElement | null>(null);
const toTriggerRef = ref<HTMLButtonElement | null>(null);
const payFromTriggerRef = ref<HTMLButtonElement | null>(null);
const debtTriggerRef = ref<HTMLButtonElement | null>(null);
const typeTabRefs = ref<(HTMLButtonElement | null)[]>([]);
const categoryChipRefs = ref<(HTMLButtonElement | null)[]>([]);
const subCatPillRefs = ref<(HTMLButtonElement | null)[]>([]);

function setTypeTabRef(el: unknown, index: number) {
  typeTabRefs.value[index] = el instanceof HTMLButtonElement ? el : null;
}

function setCategoryChipRef(el: unknown, index: number) {
  categoryChipRefs.value[index] = el instanceof HTMLButtonElement ? el : null;
}

function setSubCatPillRef(el: unknown, index: number) {
  subCatPillRefs.value[index] = el instanceof HTMLButtonElement ? el : null;
}

function toggleShortcutHelp() {
  const next = !shortcutHelpOpen.value;
  currencyMenuOpen.value = false;
  activeAccountMenu.value = null;
  datePickerOpen.value = false;
  shortcutHelpOpen.value = next;
}

function toggleKeypad() {
  if (editingCalibration.value) return;
  keypadOpen.value = !keypadOpen.value;
  try {
    window.localStorage.setItem(KEYPAD_STORAGE_KEY, keypadOpen.value ? "open" : "closed");
  } catch {
    // 忽略存储写入异常
  }
  nextTick(() => {
    amountInputRef.value?.focus();
  });
}

const typeOptions: { label: string; value: RecordType; tone: string }[] = [
  { label: "支出", value: 0, tone: "expense" },
  { label: "收入", value: 1, tone: "income" },
  { label: "转账", value: 2, tone: "transfer" },
  { label: "还款", value: 3, tone: "repay" },
];

const submitError = ref("");
const templateSavedNotice = ref("");
const editingTransaction = computed(() => {
  const id = ledger.recordPreset?.editId;
  return id ? ledger.transactions.find(tx => tx.id === id) : undefined;
});
const editingCalibration = computed(() => editingTransaction.value?.balanceAdjustment === "cash-flow");
const currencySelected = ref(false);
const customRateText = ref<string | null>(null);
const customTransferRate = ref<string | null>(null);
const legacyTransferAmount = ref<number>();
const form = reactive({
  type: 0 as RecordType,
  currency: ledger.baseCurrency as CurrencyCode,
  amountText: "",
  category: "餐饮",
  subCategory: "日常简餐",
  tags: [] as string[],
  icon: "#icon-canyin",
  name: "",
  account: "微信钱包",
  toAccount: "招商银行",
  debtAccount: "招商银行信用卡",
  date: TODAY_STR,
  remark: "",
  reimbursable: false,
  excludeFromReports: false,
});

const amountEval = computed(() => evaluateAmountExpression(form.amountText));
const parsedAmount = computed(() => (amountEval.value.valid ? amountEval.value.value : Number(form.amountText)));

function settleAmountExpression() {
  if (amountEval.value.valid && amountEval.value.hasOperator) {
    form.amountText = String(amountEval.value.value);
  }
}

const isOperatorChar = (ch: string) => /^[+\-*/×÷]$/.test(ch);

function updateAmountWithCaret(nextText: string, caretPos: number) {
  form.amountText = nextText;
  nextTick(() => {
    const input = amountInputRef.value;
    if (!input) return;
    if (document.activeElement === input || (typeof window !== "undefined" && window.innerWidth > 640)) {
      input.focus();
      try {
        input.setSelectionRange(caretPos, caretPos);
      } catch {
        // 忽略不支持选区的输入环境
      }
    }
  });
}

function handleKeypadInput(token: string) {
  if (editingCalibration.value) return;
  const input = amountInputRef.value;
  const raw = form.amountText;
  const hasSelection = input && document.activeElement === input && input.selectionStart !== null && input.selectionEnd !== null;
  let start = hasSelection ? (input.selectionStart as number) : raw.length;
  let end = hasSelection ? (input.selectionEnd as number) : raw.length;

  if (isOperatorChar(token)) {
    if (start !== end) {
      start = raw.length;
      end = raw.length;
    }
    const before = raw.slice(0, start);
    const after = raw.slice(end);
    if (!before.trim()) return;
    const trimmedBefore = before.replace(/\s+$/, "");
    const lastChar = trimmedBefore.slice(-1);
    if (isOperatorChar(lastChar)) {
      const next = trimmedBefore.slice(0, -1) + token + after;
      updateAmountWithCaret(next, trimmedBefore.length);
      return;
    }
    if (lastChar === ".") {
      const next = trimmedBefore.slice(0, -1) + token + after;
      updateAmountWithCaret(next, trimmedBefore.length);
      return;
    }
    const next = before + token + after;
    updateAmountWithCaret(next, start + token.length);
    return;
  }

  const before = raw.slice(0, start);
  const after = raw.slice(end);
  const segBefore = before.split(/[+\-*/×÷()]/).pop() ?? "";
  const segAfter = after.split(/[+\-*/×÷()]/)[0] ?? "";

  if (token === ".") {
    if (segBefore.includes(".") || segAfter.includes(".")) return;
    const insert = segBefore === "" ? "0." : ".";
    updateAmountWithCaret(before + insert + after, start + insert.length);
    return;
  }

  if (token === "00") {
    if (segBefore === "") {
      updateAmountWithCaret(before + "0" + after, start + 1);
      return;
    }
    if (segBefore === "0") return;
    updateAmountWithCaret(before + "00" + after, start + 2);
    return;
  }

  // 单个数字 0-9
  if (segBefore === "0") {
    if (token === "0") return;
    const next = before.slice(0, -1) + token + after;
    updateAmountWithCaret(next, start);
    return;
  }

  updateAmountWithCaret(before + token + after, start + token.length);
}

function handleKeypadBackspace() {
  if (editingCalibration.value) return;
  const input = amountInputRef.value;
  const raw = form.amountText;
  if (!raw) return;
  const hasSelection = input && document.activeElement === input && input.selectionStart !== null && input.selectionEnd !== null;
  const start = hasSelection ? (input.selectionStart as number) : raw.length;
  const end = hasSelection ? (input.selectionEnd as number) : raw.length;
  if (start !== end) {
    updateAmountWithCaret(raw.slice(0, start) + raw.slice(end), start);
    return;
  }
  if (start === 0) return;
  updateAmountWithCaret(raw.slice(0, start - 1) + raw.slice(end), start - 1);
}

function handleKeypadClear() {
  if (editingCalibration.value) return;
  updateAmountWithCaret("", 0);
}

function handleAmountKeydown(event: KeyboardEvent) {
  if (event.isComposing || editingCalibration.value) return;
  if (event.key === "=" && !event.metaKey && !event.ctrlKey && !event.altKey) {
    event.preventDefault();
    settleAmountExpression();
    return;
  }
  if (event.key === "Enter" && !event.metaKey && !event.ctrlKey && !event.altKey) {
    if (amountEval.value.hasOperator && amountEval.value.valid) {
      event.preventDefault();
      settleAmountExpression();
      return;
    }
    if (!isFlowMode.value && !form.name.trim() && amountEval.value.valid) {
      event.preventDefault();
      nameInputRef.value?.focus();
    }
  }
}

const currencyActiveIdx = ref(0);
const accountActiveIdx = ref(0);
const dateCursorStr = ref(TODAY_STR);

type AccountMenuKey = "single" | "from" | "to" | "payFrom" | "debt" | null;
const activeAccountMenu = ref<AccountMenuKey>(null);
const currencyMenuOpen = ref(false);
const currencyWrapRef = ref<HTMLElement | null>(null);
const singleWrapRef = ref<HTMLElement | null>(null);
const fromWrapRef = ref<HTMLElement | null>(null);
const toWrapRef = ref<HTMLElement | null>(null);
const payFromWrapRef = ref<HTMLElement | null>(null);
const debtWrapRef = ref<HTMLElement | null>(null);

const datePickerOpen = ref(false);
const dateWrapRef = ref<HTMLElement | null>(null);
const pickerYear = ref(todayYear);
const pickerMonth = ref(todayMonth);

const isFlowMode = computed(() => form.type === 2 || form.type === 3);

const fromAccountMeta = computed(() =>
  [...ledger.accounts, ...ledger.debtAccounts].find((acc) => acc.name === form.account)
);

const toAccountMeta = computed(() =>
  [...ledger.accounts, ...ledger.debtAccounts].find((acc) => acc.name === form.toAccount)
);

const transferPair = computed(() => {
  const fromCurrency = fromAccountMeta.value?.currency;
  const toCurrency = toAccountMeta.value?.currency;
  if (form.type === 2 && fromCurrency && toCurrency && fromCurrency !== toCurrency) return { fromCurrency, toCurrency };
});
watch(() => transferPair.value && `${transferPair.value.fromCurrency}/${transferPair.value.toCurrency}`, () => {
  customTransferRate.value = null;
}, { flush: "sync" });

const legacyTransfer = computed(() => {
  const tx = editingTransaction.value;
  return tx?.type === 2 && !tx.transferExchange && tx.account === form.account && tx.toAccount === form.toAccount ? tx : undefined;
});
const legacyTransferWithoutAmount = computed(() => Boolean(transferPair.value && legacyTransfer.value && legacyTransferAmount.value === undefined));
const transferRateText = computed(() => {
  const pair = transferPair.value;
  if (!pair) return "";
  if (customTransferRate.value !== null) return customTransferRate.value;
  const saved = editingTransaction.value?.transferExchange;
  if (saved?.fromCurrency === pair.fromCurrency && saved.toCurrency === pair.toCurrency) return String(saved.rate);

  const effects = legacyTransfer.value?.balanceEffects;
  const sent = effects?.find(effect => effect.accountId === fromAccountMeta.value?.id)?.cents;
  const received = effects?.find(effect => effect.accountId === toAccountMeta.value?.id)?.cents;
  const rate = sent && received ? Math.abs(received / sent) : ledger.convertAmount(1, pair.fromCurrency, pair.toCurrency);
  return Number.isFinite(rate) && rate > 0 ? String(rate) : "";
});
const activeTransferExchange = computed<TransferExchange | undefined>(() => {
  const pair = transferPair.value;
  if (!pair) return undefined;
  const rate = Number(transferRateText.value);
  const tx = editingTransaction.value;
  const saved = tx?.transferExchange;
  if (tx?.account === form.account && tx.toAccount === form.toAccount && tx.amount === parsedAmount.value &&
      saved?.rate === rate && saved.fromCurrency === pair.fromCurrency && saved.toCurrency === pair.toCurrency) return saved;
  return { ...pair, rate, settlementUnit: "currency" };
});
const transferReceivedCents = computed(() => activeTransferExchange.value
  ? transferCreditCents(parsedAmount.value, activeTransferExchange.value) : NaN);
const transferReceivedText = computed(() => ledger.formatCurrency(transferReceivedCents.value / 100, transferPair.value?.toCurrency, { bypassPrivacy: true }));

const selectedDebtMeta = computed(() =>
  ledger.debtAccounts.find((d) => d.name === form.debtAccount)
);

const accountCategoryOrder = ["资金账户", "充值账户", "理财账户", "应收应付"] as const;
const groupedAssetAccounts = computed(() =>
  accountCategoryOrder
    .map((category) => ({
      category: category === "应收应付" ? "应收应付（借出 / 押金 / 代垫）" : category,
      items: ledger.accounts.filter((acc) => acc.category === category),
    }))
    .filter((group) => group.items.length > 0)
);

const groupedTransferAccounts = computed(() => [
  ...groupedAssetAccounts.value,
  ...(ledger.payableAccounts.length ? [{ category: "应收应付（借入 / 应付）", items: ledger.payableAccounts }] : []),
]);

const groupedDebtAccounts = computed(() => [
  ...(ledger.creditCardAccounts.length ? [{ category: "信用账户", items: ledger.creditCardAccounts }] : []),
  ...(ledger.payableAccounts.length ? [{ category: "应收应付（借入 / 应付）", items: ledger.payableAccounts }] : []),
]);

const groupedSingleAccounts = computed(() => [
  ...groupedAssetAccounts.value,
  ...(ledger.creditCardAccounts.length ? [{ category: "信用账户", items: ledger.creditCardAccounts }] : []),
  ...(ledger.payableAccounts.length ? [{ category: "应收应付（借入 / 应付）", items: ledger.payableAccounts }] : []),
]);
const recordCategories = computed(() =>
  ledger.getCategoriesForBook(ledger.recordPreset?.book ?? ledger.currentBook)
);
const filteredCategories = computed(() =>
  recordCategories.value.filter((item) => item.type === form.type)
);

const activeSubCategories = computed(() => {
  const found = recordCategories.value.find(
    (item) => item.type === form.type && item.name === form.category
  );
  return found?.subCategories || [];
});

const amountBoxClass = computed(() => {
  if (form.type === 0) return "amount-box--expense";
  if (form.type === 1) return "amount-box--income";
  if (form.type === 2) return "amount-box--transfer";
  return "amount-box--repay";
});

const modalToneClass = computed(() => {
  if (form.type === 0) return "modal-card--expense";
  if (form.type === 1) return "modal-card--income";
  if (form.type === 2) return "modal-card--transfer";
  return "modal-card--repay";
});

const selectedCurrencyMeta = computed(
  () =>
    ledger.exchangeRates.find((r) => r.code === form.currency) ||
    ledger.exchangeRates[0]
);
const amountSymbol = computed(() => {
  const code = transferPair.value?.fromCurrency;
  if (!code) return selectedCurrencyMeta.value.symbol;
  return ledger.exchangeRates.find(rate => rate.code === code)?.symbol ?? code;
});

const entryCurrency = computed(() =>
  editingTransaction.value ? editingTransaction.value.currency ?? "CNY" : ledger.baseCurrency
);
const existingRate = computed(() => {
  const tx = editingTransaction.value;
  if (!tx || tx.originalCurrency !== form.currency || !tx.originalAmount) return undefined;
  return tx.exchangeRate ?? tx.amount / tx.originalAmount;
});
const rateText = computed(() => {
  const rate = existingRate.value ?? ledger.convertAmount(1, form.currency, entryCurrency.value);
  return customRateText.value ?? (Number.isFinite(rate) ? String(rate) : "");
});
const appliedRate = computed(() => form.currency === entryCurrency.value ? 1 : Number(rateText.value));
watch(() => form.currency, () => { customRateText.value = null; }, { flush: "sync" });

const originalUnchanged = computed(() => {
  const previous = editingTransaction.value;
  return Boolean(previous && parsedAmount.value === (previous.originalAmount ?? previous.amount) &&
    form.currency === (previous.originalCurrency ?? previous.currency ?? "CNY") &&
    appliedRate.value === (existingRate.value ?? 1));
});
const entryAmount = computed(() => {
  const previous = editingTransaction.value;
  if (originalUnchanged.value && previous) return previous.amount;
  const original = parsedAmount.value;
  if (original === 0 && appliedRate.value > 0) return 0;
  return convertToAccountCents(original, appliedRate.value, currencyUnitCents(entryCurrency.value)) / 100;
});
const convertedPreviewText = computed(() => ledger.formatCurrency(entryAmount.value, entryCurrency.value, { bypassPrivacy: true }));

const amountBoxLabel = computed(() => {
  if (transferPair.value) return `转出金额 (${transferPair.value.fromCurrency})`;
  if (form.type === 2) return `转账金额 (${form.currency})`;
  if (form.type === 3) return `还款金额 (${form.currency})`;
  return `交易金额 (${form.currency})`;
});

const namePlaceholder = computed(() => {
  if (form.type === 2) return "例如：资金调拨、余额提现（选填）";
  if (form.type === 3) return "例如：信用卡还款、按揭月供（选填）";
  return "例如：午餐、地铁、薪资";
});

const remarkPlaceholder = computed(() => {
  if (form.type === 2) return "补充转账说明（选填）";
  if (form.type === 3) return "补充还款说明（选填）";
  return "补充地点或对象";
});

const formattedDisplayDate = computed(() => {
  const [y, m, d] = form.date.split("-").map(Number);
  if (!y || !m || !d) return form.date;
  return `${y}/${String(m).padStart(2, "0")}/${String(d).padStart(2, "0")}`;
});

function formatDateStr(y: number, m: number, d: number) {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const pickerCells = computed(() => {
  const year = pickerYear.value;
  const month = pickerMonth.value;
  const firstDay = new Date(year, month - 1, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const cellCount = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  return Array.from({ length: cellCount }, (_, index) => {
    const dt = new Date(year, month - 1, 1 - startOffset + index);
    const cellMonth = dt.getMonth() + 1;
    const day = dt.getDate();
    const dateStr = formatDateStr(dt.getFullYear(), cellMonth, day);
    return {
      dateStr,
      day,
      inMonth: cellMonth === month,
      isToday: dateStr === TODAY_STR,
    };
  });
});

const activeAccountOptions = computed<Array<{ name: string }>>(() => {
  const menu = activeAccountMenu.value;
  if (!menu) return [];
  const groups =
    menu === "single"
      ? groupedSingleAccounts.value
      : menu === "from" || menu === "to"
        ? groupedTransferAccounts.value
        : menu === "payFrom"
          ? groupedAssetAccounts.value
          : groupedDebtAccounts.value;
  const list: Array<{ name: string }> = [];
  for (const group of groups) {
    for (const item of group.items) {
      list.push({ name: item.name });
    }
  }
  return list;
});

const activeAccountHighlightedName = computed(() => {
  const list = activeAccountOptions.value;
  if (!list.length) return "";
  const clamped = Math.min(Math.max(accountActiveIdx.value, 0), list.length - 1);
  return list[clamped]?.name ?? "";
});

function highlightAccountByName(name: string) {
  const idx = activeAccountOptions.value.findIndex((item) => item.name === name);
  if (idx >= 0) accountActiveIdx.value = idx;
}

function getAccountTriggerRef(menu: Exclude<AccountMenuKey, null>) {
  if (menu === "single") return singleTriggerRef.value;
  if (menu === "from") return fromTriggerRef.value;
  if (menu === "to") return toTriggerRef.value;
  if (menu === "payFrom") return payFromTriggerRef.value;
  return debtTriggerRef.value;
}

function scrollHighlightedIntoView(container: HTMLElement | null) {
  nextTick(() => {
    const highlighted = container?.querySelector<HTMLElement>(".is-highlighted");
    highlighted?.scrollIntoView({ block: "nearest" });
  });
}

function openAccountMenu(menu: Exclude<AccountMenuKey, null>) {
  datePickerOpen.value = false;
  currencyMenuOpen.value = false;
  shortcutHelpOpen.value = false;
  activeAccountMenu.value = menu;
  const selectedName = menu === "to" ? form.toAccount : menu === "debt" ? form.debtAccount : form.account;
  const idx = activeAccountOptions.value.findIndex((item) => item.name === selectedName);
  accountActiveIdx.value = idx >= 0 ? idx : 0;
  scrollHighlightedIntoView(accountPopoverRef.value);
}

function toggleAccountMenu(menu: Exclude<AccountMenuKey, null>) {
  if (activeAccountMenu.value === menu) {
    activeAccountMenu.value = null;
    return;
  }
  openAccountMenu(menu);
}

function openAccountMenuByKey(menu: Exclude<AccountMenuKey, null>) {
  if (editingCalibration.value && menu === "single") return;
  if (activeAccountMenu.value !== menu) {
    openAccountMenu(menu);
  }
}

function openCurrencyMenu() {
  datePickerOpen.value = false;
  activeAccountMenu.value = null;
  shortcutHelpOpen.value = false;
  currencyMenuOpen.value = true;
  const idx = ledger.exchangeRates.findIndex((r) => r.code === form.currency);
  currencyActiveIdx.value = idx >= 0 ? idx : 0;
  scrollHighlightedIntoView(currencyPopoverRef.value);
}

function toggleCurrencyMenu() {
  if (currencyMenuOpen.value) {
    currencyMenuOpen.value = false;
    return;
  }
  openCurrencyMenu();
}

function openCurrencyMenuByKey() {
  if (editingCalibration.value) return;
  if (!currencyMenuOpen.value) {
    openCurrencyMenu();
  }
}

function pickCurrency(code: CurrencyCode) {
  currencySelected.value = true;
  form.currency = code;
  currencyMenuOpen.value = false;
}

function fillDebtPayoff() {
  if (!selectedDebtMeta.value) return;
  currencySelected.value = true;
  form.currency = selectedDebtMeta.value.currency;
  form.amountText = String(selectedDebtMeta.value.balance);
  currencyMenuOpen.value = false;
}

function pickSingleAccount(name: string) {
  form.account = name;
  if (!currencySelected.value) form.currency = ledger.getAccountCurrency(name);
  activeAccountMenu.value = null;
}

function pickPayFromAccount(name: string) {
  form.account = name;
  if (!currencySelected.value && !form.amountText) form.currency = ledger.getAccountCurrency(name);
  activeAccountMenu.value = null;
}

function pickDebtAccount(name: string) {
  form.debtAccount = name;
  if (!currencySelected.value && !form.amountText) form.currency = ledger.getAccountCurrency(name);
  activeAccountMenu.value = null;
}

function pickTransferAccount(side: "from" | "to", name: string) {
  const wasCrossCurrency = Boolean(transferPair.value);
  if (side === "from") {
    if (name === form.toAccount) {
      form.toAccount = form.account;
    }
    form.account = name;
    if (!currencySelected.value) form.currency = ledger.getAccountCurrency(name);
  } else {
    if (name === form.account) {
      form.account = form.toAccount;
      if (!currencySelected.value) form.currency = ledger.getAccountCurrency(form.account);
    }
    form.toAccount = name;
  }
  if (wasCrossCurrency && !transferPair.value) form.currency = ledger.getAccountCurrency(form.account);
  if (form.type === 2) form.currency = ledger.getAccountCurrency(form.account);
  activeAccountMenu.value = null;
}

function swapTransferAccounts() {
  const prevFrom = form.account;
  form.account = form.toAccount;
  form.toAccount = prevFrom;
  if (!currencySelected.value) form.currency = ledger.getAccountCurrency(form.account);
  if (form.type === 2) form.currency = ledger.getAccountCurrency(form.account);
}

function openDatePicker() {
  activeAccountMenu.value = null;
  currencyMenuOpen.value = false;
  shortcutHelpOpen.value = false;
  const [y, m] = form.date.split("-").map(Number);
  if (y && m) {
    pickerYear.value = y;
    pickerMonth.value = m;
  }
  dateCursorStr.value = form.date;
  datePickerOpen.value = true;
}

function toggleDatePicker() {
  if (editingCalibration.value) return;
  if (datePickerOpen.value) {
    datePickerOpen.value = false;
    return;
  }
  openDatePicker();
}

function openDatePickerByKey() {
  if (editingCalibration.value) return;
  if (!datePickerOpen.value) {
    openDatePicker();
  }
}

function shiftDateCursor(deltaDays: number) {
  const base = dateCursorStr.value || form.date || TODAY_STR;
  const [y, m, d] = base.split("-").map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const nextY = dt.getFullYear();
  const nextM = dt.getMonth() + 1;
  const nextD = dt.getDate();
  dateCursorStr.value = formatDateStr(nextY, nextM, nextD);
  pickerYear.value = nextY;
  pickerMonth.value = nextM;
}

function shiftDateCursorByMonth(deltaMonths: number) {
  const base = dateCursorStr.value || form.date || TODAY_STR;
  const [y, m, d] = base.split("-").map(Number);
  const targetFirst = new Date(y, m - 1 + deltaMonths, 1);
  const targetYear = targetFirst.getFullYear();
  const targetMonth = targetFirst.getMonth() + 1;
  const maxDay = new Date(targetYear, targetMonth, 0).getDate();
  dateCursorStr.value = formatDateStr(targetYear, targetMonth, Math.min(d, maxDay));
  pickerYear.value = targetYear;
  pickerMonth.value = targetMonth;
}

function shiftPickerMonth(delta: number) {
  const next = new Date(pickerYear.value, pickerMonth.value - 1 + delta, 1);
  pickerYear.value = next.getFullYear();
  pickerMonth.value = next.getMonth() + 1;
}

function pickDate(dateStr: string) {
  form.date = dateStr;
  dateCursorStr.value = dateStr;
  const [y, m] = dateStr.split("-").map(Number);
  pickerYear.value = y;
  pickerMonth.value = m;
  datePickerOpen.value = false;
  nextTick(() => dateTriggerRef.value?.focus());
}

function pickRelativeDay(offsetDays: number) {
  const [y, m, d] = TODAY_STR.split("-").map(Number);
  const dt = new Date(y, m - 1, d + offsetDays);
  pickDate(formatDateStr(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()));
}

const autoGeneratedNames = computed(
  () =>
    new Set([
      ...ledger.currentCategories.map((c) => c.name),
      ...ledger.currentCategories.flatMap((c) => c.subCategories.map((s) => s.name)),
      "账户转账",
      "账单还款",
    ])
);

function selectType(type: RecordType) {
  form.type = type;
  activeAccountMenu.value = null;
  if (autoGeneratedNames.value.has(form.name)) {
    form.name = "";
  }
  const first = recordCategories.value.find((c) => c.type === type);
  if (first) {
    form.category = first.name;
    form.subCategory = first.subCategories[0]?.name || "";
    form.icon = first.subCategories[0]?.icon || first.icon;
  }
  if (type === 2) {
    const transferPool = [...ledger.accounts, ...ledger.payableAccounts];
    if (!transferPool.some((account) => account.name === form.account)) {
      form.account = transferPool[0]?.name ?? "";
    }
    if (!transferPool.some((account) => account.name === form.toAccount)) {
      form.toAccount = transferPool.find((account) => account.name !== form.account)?.name ?? "";
    }
    if (form.account === form.toAccount) {
      const fallback = transferPool.find((a) => a.name !== form.account);
      if (fallback) form.toAccount = fallback.name;
    }
    form.currency = ledger.getAccountCurrency(form.account);
  } else if (type === 3) {
    if (!ledger.accounts.some((account) => account.name === form.account)) {
      form.account = ledger.accounts[0]?.name ?? "";
    }
    if (!currencySelected.value && selectedDebtMeta.value) {
      form.currency = selectedDebtMeta.value.currency;
    }
  }
}

function selectCategory(cat: { name: string; icon: string; subCategories: SubCategoryMeta[] }) {
  form.category = cat.name;
  const firstSub = cat.subCategories[0];
  form.subCategory = firstSub?.name || "";
  form.icon = firstSub?.icon || cat.icon;
  if (!form.name || autoGeneratedNames.value.has(form.name)) {
    form.name = form.subCategory || cat.name;
  }
}

function selectSubCategory(sub: SubCategoryMeta) {
  form.subCategory = sub.name;
  form.icon = sub.icon;
  if (!form.name || autoGeneratedNames.value.has(form.name)) {
    form.name = sub.name;
  }
}

function toggleTag(tagName: string) {
  if (form.tags.includes(tagName)) {
    form.tags = form.tags.filter((t) => t !== tagName);
  } else {
    form.tags = [...form.tags, tagName];
  }
}

function handleTypeTabKeydown(event: KeyboardEvent, idx: number) {
  if (editingCalibration.value) return;
  let nextIdx = idx;
  if (event.key === "ArrowRight") nextIdx = (idx + 1) % typeOptions.length;
  else if (event.key === "ArrowLeft") nextIdx = (idx - 1 + typeOptions.length) % typeOptions.length;
  else if (event.key === "Home") nextIdx = 0;
  else if (event.key === "End") nextIdx = typeOptions.length - 1;
  else return;
  event.preventDefault();
  selectType(typeOptions[nextIdx].value);
  nextTick(() => typeTabRefs.value[nextIdx]?.focus());
}

function handleCategoryKeydown(event: KeyboardEvent, idx: number) {
  const list = filteredCategories.value;
  if (!list.length) return;
  const cols = 4;
  let nextIdx = idx;
  if (event.key === "ArrowRight") nextIdx = (idx + 1) % list.length;
  else if (event.key === "ArrowLeft") nextIdx = (idx - 1 + list.length) % list.length;
  else if (event.key === "ArrowDown") nextIdx = Math.min(idx + cols, list.length - 1);
  else if (event.key === "ArrowUp") nextIdx = Math.max(idx - cols, 0);
  else if (event.key === "Home") nextIdx = 0;
  else if (event.key === "End") nextIdx = list.length - 1;
  else return;
  event.preventDefault();
  selectCategory(list[nextIdx]);
  nextTick(() => categoryChipRefs.value[nextIdx]?.focus());
}

function handleSubCategoryKeydown(event: KeyboardEvent, idx: number) {
  const list = activeSubCategories.value;
  if (!list.length) return;
  let nextIdx = idx;
  if (event.key === "ArrowRight") nextIdx = (idx + 1) % list.length;
  else if (event.key === "ArrowLeft") nextIdx = (idx - 1 + list.length) % list.length;
  else if (event.key === "Home") nextIdx = 0;
  else if (event.key === "End") nextIdx = list.length - 1;
  else return;
  event.preventDefault();
  selectSubCategory(list[nextIdx]);
  nextTick(() => subCatPillRefs.value[nextIdx]?.focus());
}

function handleKeydown(event: KeyboardEvent) {
  if (!ledger.recordModalOpen || event.isComposing) return;

  // Cmd/Ctrl + Enter：随时保存账单
  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
    event.preventDefault();
    settleAmountExpression();
    currencyMenuOpen.value = false;
    activeAccountMenu.value = null;
    datePickerOpen.value = false;
    submitRecord();
    return;
  }

  // Alt/Option 组合快捷键（跨 macOS / Windows 统一用 event.code 识别）
  if (event.altKey && !event.ctrlKey && !event.metaKey) {
    if (!editingCalibration.value) {
      const typeMap: Record<string, RecordType> = {
        Digit1: 0,
        Digit2: 1,
        Digit3: 2,
        Digit4: 3,
      };
      if (event.code in typeMap) {
        event.preventDefault();
        selectType(typeMap[event.code]);
        return;
      }
      if (event.code === "KeyK") {
        event.preventDefault();
        toggleKeypad();
        return;
      }
      if (event.code === "KeyD") {
        event.preventDefault();
        toggleDatePicker();
        return;
      }
    }
    if (event.code === "KeyX" && form.type === 2) {
      event.preventDefault();
      swapTransferAccounts();
      return;
    }
  }

  // 币种下拉键盘导航
  if (currencyMenuOpen.value) {
    const list = ledger.exchangeRates;
    if (event.key === "Escape") {
      event.preventDefault();
      currencyMenuOpen.value = false;
      nextTick(() => currencyTriggerRef.value?.focus());
      return;
    }
    if (!list.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      currencyActiveIdx.value = (currencyActiveIdx.value + 1) % list.length;
      scrollHighlightedIntoView(currencyPopoverRef.value);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      currencyActiveIdx.value = (currencyActiveIdx.value - 1 + list.length) % list.length;
      scrollHighlightedIntoView(currencyPopoverRef.value);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      currencyActiveIdx.value = 0;
      scrollHighlightedIntoView(currencyPopoverRef.value);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      currencyActiveIdx.value = list.length - 1;
      scrollHighlightedIntoView(currencyPopoverRef.value);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const chosen = list[currencyActiveIdx.value];
      if (chosen) pickCurrency(chosen.code);
      nextTick(() => currencyTriggerRef.value?.focus());
      return;
    }
    return;
  }

  // 账户下拉键盘导航
  if (activeAccountMenu.value) {
    const menu = activeAccountMenu.value;
    const list = activeAccountOptions.value;
    if (event.key === "Escape") {
      event.preventDefault();
      activeAccountMenu.value = null;
      nextTick(() => getAccountTriggerRef(menu)?.focus());
      return;
    }
    if (!list.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      accountActiveIdx.value = (accountActiveIdx.value + 1) % list.length;
      scrollHighlightedIntoView(accountPopoverRef.value);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      accountActiveIdx.value = (accountActiveIdx.value - 1 + list.length) % list.length;
      scrollHighlightedIntoView(accountPopoverRef.value);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      accountActiveIdx.value = 0;
      scrollHighlightedIntoView(accountPopoverRef.value);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      accountActiveIdx.value = list.length - 1;
      scrollHighlightedIntoView(accountPopoverRef.value);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const chosen = list[accountActiveIdx.value];
      if (chosen) {
        if (menu === "single") pickSingleAccount(chosen.name);
        else if (menu === "from" || menu === "to") pickTransferAccount(menu, chosen.name);
        else if (menu === "payFrom") pickPayFromAccount(chosen.name);
        else pickDebtAccount(chosen.name);
      }
      nextTick(() => getAccountTriggerRef(menu)?.focus());
      return;
    }
    return;
  }

  // 日历浮层键盘导航
  if (datePickerOpen.value) {
    if (event.key === "Escape") {
      event.preventDefault();
      datePickerOpen.value = false;
      nextTick(() => dateTriggerRef.value?.focus());
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      shiftDateCursor(-1);
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      shiftDateCursor(1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      shiftDateCursor(-7);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      shiftDateCursor(7);
      return;
    }
    if (event.key === "PageUp") {
      event.preventDefault();
      shiftDateCursorByMonth(-1);
      return;
    }
    if (event.key === "PageDown") {
      event.preventDefault();
      shiftDateCursorByMonth(1);
      return;
    }
    if ((event.key === "t" || event.key === "T") && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      pickRelativeDay(0);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      if (event.target instanceof HTMLElement && event.target.closest(".dp-nav, .dp-quick")) return;
      event.preventDefault();
      pickDate(dateCursorStr.value || form.date);
      return;
    }
    return;
  }

  if (event.key === "Escape") {
    if (shortcutHelpOpen.value) {
      event.preventDefault();
      shortcutHelpOpen.value = false;
      return;
    }
    event.preventDefault();
    ledger.closeRecordModal();
  }
}

function handleDocumentClick(event: MouseEvent) {
  const target = event.target as Node;
  if (shortcutHelpOpen.value && shortcutWrapRef.value && !shortcutWrapRef.value.contains(target)) {
    shortcutHelpOpen.value = false;
  }
  const menuRefMap: Record<Exclude<AccountMenuKey, null>, typeof singleWrapRef> = {
    single: singleWrapRef,
    from: fromWrapRef,
    to: toWrapRef,
    payFrom: payFromWrapRef,
    debt: debtWrapRef,
  };
  if (currencyMenuOpen.value && currencyWrapRef.value && !currencyWrapRef.value.contains(target)) {
    currencyMenuOpen.value = false;
  }
  if (activeAccountMenu.value) {
    const wrap = menuRefMap[activeAccountMenu.value]?.value;
    if (wrap && !wrap.contains(target)) {
      activeAccountMenu.value = null;
    }
  }
  if (datePickerOpen.value && dateWrapRef.value && !dateWrapRef.value.contains(target)) {
    datePickerOpen.value = false;
  }
}

onMounted(() => {
  window.addEventListener("keydown", handleKeydown);
  document.addEventListener("click", handleDocumentClick);
});

onUnmounted(() => {
  window.removeEventListener("keydown", handleKeydown);
  document.removeEventListener("click", handleDocumentClick);
});

watch(
  () => ledger.recordModalOpen,
  (open) => {
    datePickerOpen.value = false;
    activeAccountMenu.value = null;
    currencyMenuOpen.value = false;
    shortcutHelpOpen.value = false;
    if (!open) return;
    submitError.value = "";
    templateSavedNotice.value = "";
    const preset = ledger.recordPreset;
    tagsDrawerOpen.value = Boolean(preset?.tags?.length);
    currencySelected.value = Boolean(preset?.editId);
    customRateText.value = null;
    customTransferRate.value = null;
    legacyTransferAmount.value = undefined;
    form.type = preset?.type ?? 0;
    const defaultCat =
      recordCategories.value.find((c) => c.type === form.type) ||
      recordCategories.value[0] ||
      categoryMetaList[0];
    form.category = preset?.category ?? defaultCat.name;
    const matchedCat =
      recordCategories.value.find((c) => c.type === form.type && c.name === form.category) ||
      defaultCat;
    const matchedSub =
      matchedCat.subCategories.find((s) => s.name === preset?.subCategory) ||
      matchedCat.subCategories[0];
    form.subCategory = preset?.subCategory ?? matchedSub?.name ?? "";
    form.icon = preset?.icon ?? matchedSub?.icon ?? matchedCat.icon;
    form.name = preset?.name ?? "";
    form.amountText = preset?.amount ? String(preset.amount) : "";
    const presetAccount = [...ledger.accounts, ...ledger.debtAccounts].find(account => account.name === preset?.account);
    form.account = presetAccount?.name ?? (preset?.requirePresetAccount ? "" : ledger.accounts[0]?.name ?? "");
    form.currency = preset?.currency ?? ledger.getAccountCurrency(form.account);
    const defaultDest = ledger.accounts.find((a) => a.name !== form.account);
    form.toAccount = preset?.toAccount ?? defaultDest?.name ?? "";
    const oldTransfer = legacyTransfer.value;
    if (transferPair.value && oldTransfer) {
      const originalCurrency = oldTransfer.originalCurrency ?? oldTransfer.currency ?? "CNY";
      const booked = oldTransfer.balanceEffects?.find(effect => effect.accountId === fromAccountMeta.value?.id);
      const sent = booked ? Math.abs(booked.cents) / 100
        : ledger.convertAmount(oldTransfer.originalAmount ?? oldTransfer.amount, originalCurrency, transferPair.value.fromCurrency);
      const rounded = toAccountCents(sent) / 100;
      if (Number.isFinite(rounded) && rounded > 0) {
        legacyTransferAmount.value = rounded;
        form.amountText = String(legacyTransferAmount.value);
      } else form.amountText = "";
    }
    form.debtAccount = preset?.debtAccount ?? ledger.debtAccounts[0]?.name ?? "";
    form.date = preset?.date || ledger.selectedDate || walletToday();
    form.remark = preset?.remark ?? "";
    form.tags = preset?.tags ? [...preset.tags] : [];
    form.reimbursable = preset?.type === 0 || preset?.type === undefined ? Boolean(preset?.reimbursable) : false;
    form.excludeFromReports = Boolean(preset?.excludeFromReports);

    const [y, m] = form.date.split("-").map(Number);
    if (y && m) {
      pickerYear.value = y;
      pickerMonth.value = m;
    }
    dateCursorStr.value = form.date;

    nextTick(() => {
      if (editingCalibration.value) {
        nameInputRef.value?.focus();
        return;
      }
      const input = amountInputRef.value;
      if (!input) return;
      input.focus();
      if (form.amountText) {
        input.select();
      }
    });
  }
);

function saveAsTemplate() {
  submitError.value = "";
  templateSavedNotice.value = "";
  const amount = amountEval.value.valid ? amountEval.value.value : NaN;
  if (!Number.isFinite(amount) || amount <= 0) {
    submitError.value = "请先填写有效金额，再存为常用模板。";
    return;
  }
  if (!fromAccountMeta.value) {
    submitError.value = "请先选择账户，再存为常用模板。";
    return;
  }
  if (form.type === 2 && (!toAccountMeta.value || form.account === form.toAccount)) {
    submitError.value = "请先选择不同的转出与转入账户。";
    return;
  }
  if (form.type === 3 && !selectedDebtMeta.value) {
    submitError.value = "请先选择要还款的负债账户。";
    return;
  }
  const label = (form.name || form.subCategory || form.category || (form.type === 2 ? `${form.account}→${form.toAccount}` : `还${form.debtAccount}`)).trim();
  const ok = ledger.addTemplate({
    label,
    name: form.name || label,
    category: form.type === 2 ? "转账" : form.type === 3 ? "还款" : form.category,
    subCategory: form.type === 2 || form.type === 3 ? "" : form.subCategory,
    amount,
    account: form.account,
    ...(form.type === 2 ? { toAccount: form.toAccount } : {}),
    ...(form.type === 3 ? { debtAccount: form.debtAccount } : {}),
    type: form.type,
    icon: form.type === 2 ? "#icon-zhuanzhang" : form.type === 3 ? "#icon-duizhangdan" : form.icon,
    remark: form.remark,
    book: ledger.recordPreset?.book ?? ledger.currentBook,
    ...(form.type === 0 && form.reimbursable ? { reimbursable: true } : {}),
    ...(form.excludeFromReports ? { excludeFromReports: true } : {}),
  });
  if (ok) {
    templateSavedNotice.value = `已将「${label}」存入快捷模板，可在顶栏、首页或设置中一键套用。`;
  }
}

function submitRecord() {
  if (ledger.savingWallet || ledger.resettingWallet) return;
  submitError.value = "";
  templateSavedNotice.value = "";
  const previous = editingTransaction.value;
  if (previous?.balanceAdjustment === "cash-flow") {
    const saved = ledger.addTransaction({
      ...previous, name: form.name, category: form.category, subCategory: form.subCategory,
      icon: form.icon, tags: [...form.tags], remark: form.remark,
    }, previous.id);
    if (saved) ledger.closeRecordModal();
    else submitError.value = "无法保存校准明细，请重新打开后再试。";
    return;
  }
  const legacy = transferPair.value ? legacyTransfer.value : undefined;
  const transferMetadata = {
    name: form.name || "账户转账", tags: [...form.tags], date: form.date, remark: form.remark,
  };
  const originalAmount = amountEval.value.valid ? amountEval.value.value : Number(form.amountText);
  if (legacy && legacyTransferWithoutAmount.value && form.amountText === "" &&
      customTransferRate.value === null) {
    if (ledger.addTransaction({ ...legacy, ...transferMetadata }, legacy.id)) ledger.closeRecordModal();
    else submitError.value = "无法保存这笔转账，请重新打开后再试。";
    return;
  }
  if (!Number.isFinite(originalAmount) || originalAmount <= 0 || originalAmount > 1e12) {
    submitError.value = "请输入有效金额。";
    return;
  }
  if (!fromAccountMeta.value) {
    submitError.value = "请选择账户。可以在「设置 › 账户设置」中添加。";
    return;
  }
  if (form.type === 2 && (!toAccountMeta.value || form.account === form.toAccount)) {
    submitError.value = "请选择不同的转出和转入账户。";
    return;
  }
  if (form.type === 3 && !selectedDebtMeta.value) {
    submitError.value = "请选择要还款的信用账户。";
    return;
  }

  const preset = ledger.recordPreset;
  const exchange = activeTransferExchange.value;
  if (exchange) {
    if (!Number.isFinite(exchange.rate) || exchange.rate <= 0) {
      submitError.value = "请输入大于 0 的转账汇率。";
      return;
    }
    if (!Number.isSafeInteger(transferReceivedCents.value) || transferReceivedCents.value <= 0 || transferReceivedCents.value > 1e14) {
      submitError.value = "到账金额须大于零且不超过 1 万亿，请检查转出金额和汇率。";
      return;
    }
    if (ledger.addTransaction({
      ...transferMetadata,
      type: 2, category: "转账", icon: "#icon-zhuanzhang",
      account: form.account, toAccount: form.toAccount, book: preset?.book,
      amount: originalAmount, currency: exchange.fromCurrency, transferExchange: exchange,
      remark: transferMetadata.remark || (previous ? "" : `${form.account} 转入 ${form.toAccount}`),
    }, preset?.editId)) ledger.closeRecordModal();
    else submitError.value = "无法更新转出或转入账户余额，请检查金额后重试。";
    return;
  }

  if (form.type === 2) {
    const fromCurrency = fromAccountMeta.value.currency;
    const saved = ledger.addTransaction({
      ...transferMetadata,
      type: 2, category: "转账", icon: "#icon-zhuanzhang",
      account: form.account, toAccount: form.toAccount, book: preset?.book,
      amount: originalAmount, currency: fromCurrency,
      originalAmount, originalCurrency: fromCurrency,
      remark: transferMetadata.remark || (previous ? "" : `${form.account} 转入 ${form.toAccount}`),
    }, preset?.editId);
    if (saved) ledger.closeRecordModal();
    else submitError.value = "无法更新转出或转入账户余额，请检查金额后重试。";
    return;
  }

  if (form.type === 3) {
    // 还款按用户填写的还款币种记录，信用卡到账金额由账户币种和当前汇率折算。
    const saved = ledger.addTransaction({
      ...transferMetadata,
      type: 3, category: "还款", icon: "#icon-duizhangdan",
      account: form.account, debtAccount: form.debtAccount, book: preset?.book,
      amount: originalAmount, currency: form.currency,
      originalAmount, originalCurrency: form.currency,
      remark: transferMetadata.remark || (previous ? "" : `${form.account} 还款 ${form.debtAccount}`),
    }, preset?.editId);
    if (saved) ledger.closeRecordModal();
    else submitError.value = "无法更新付款账户或信用账户余额，请检查币种和金额后重试。";
    return;
  }

  const rate = appliedRate.value;
  if (!Number.isFinite(rate) || rate <= 0) {
    submitError.value = "请输入大于 0 的入账汇率。";
    return;
  }
  const amount = entryAmount.value;
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e12) {
    submitError.value = "折算后的入账金额超出范围，请检查金额和汇率。";
    return;
  }

  const base = {
    amount,
    currency: entryCurrency.value,
    book: preset?.book,
    occurrence: preset?.occurrence,
    originalAmount,
    originalCurrency: form.currency,
    exchangeRate: form.currency === entryCurrency.value ? undefined : originalUnchanged.value ? previous?.exchangeRate : rate,
    tags: [...form.tags],
    account: form.account,
    date: form.date,
  };
  const foreignTag = !previous && form.currency !== ledger.baseCurrency
    ? ` · 原币 ${selectedCurrencyMeta.value.symbol}${originalAmount.toLocaleString("zh-CN")} ${form.currency}`
    : "";
  function remark(fallback: string) {
    return previous ? form.remark : (form.remark || fallback) + foreignTag;
  }

  const saved = ledger.addTransaction({
    ...base,
    type: form.type,
    category: form.category,
    subCategory: previous ? form.subCategory : form.subCategory || form.category,
    icon: form.icon,
    name: form.name || form.subCategory || form.category,
    remark: remark(`${form.account} · ${form.subCategory || form.category}`),
    reimbursable: form.type === 0 ? form.reimbursable : undefined,
    excludeFromReports: form.excludeFromReports,
  }, preset?.editId);
  if (saved) ledger.closeRecordModal();
  else submitError.value = preset?.occurrence && !preset.editId && ledger.bookedOccurrences.has(preset.occurrence)
    ? "该周期账单本月已入账。"
    : "无法更新账户余额，请核对账户及汇率后重试。";
}
</script>

<style scoped lang="scss">
.record-legacy-note {
  margin: 0;
  font-size: 12px;
  color: var(--ht-ink-secondary);
}

.record-submit-error {
  margin: 0;
  color: var(--ht-accent);
  font-size: 12.5px;
}

.record-template-notice {
  margin: 0;
  font-size: 12.5px;
  color: var(--ht-money-income-ink);
}

.amount-box__calc-chip {
  flex: none;
  padding: 2px 8px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface);
  border: 1px solid var(--ht-line-strong);
  font-size: 12px;
  font-weight: 600;
  color: var(--ht-ink);
  cursor: pointer;
}

.extra-options-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.extra-options-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  min-height: 30px;
}

.flag-group {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.flag-pill {
  height: 28px;
  padding: 0 10px 0 8px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
  font-size: 12px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;

  input {
    margin: 0;
    width: 13px;
    height: 13px;
    accent-color: var(--modal-tone, var(--ht-accent));
    cursor: pointer;
  }

  &:hover {
    border-color: var(--ht-line-strong);
    color: var(--ht-ink);
  }

  &.is-checked {
    border-color: var(--modal-tone-border, var(--ht-accent-border));
    background: var(--modal-tone-bg, var(--ht-accent-soft));
    color: var(--modal-tone-text, var(--ht-accent));
    font-weight: 600;
  }
}

.tags-toggle-btn {
  margin-left: auto;
  height: 28px;
  padding: 0 10px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 12px;
  font-weight: 550;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;

  &:hover {
    border-color: var(--ht-line-strong);
    color: var(--ht-ink);
  }

  &.has-tags,
  &.is-open {
    border-color: var(--modal-tone-border, var(--ht-accent-border));
    background: var(--modal-tone-bg, var(--ht-accent-soft));
    color: var(--modal-tone-text, var(--ht-accent));
  }
}

.tags-toggle-badge {
  min-width: 16px;
  height: 16px;
  padding: 0 5px;
  border-radius: var(--ht-radius-pill);
  background: var(--modal-tone, var(--ht-accent));
  color: var(--modal-tone-btn-ink, #ffffff);
  font-size: 10px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.tags-toggle-chevron {
  display: inline-flex;
  transition: transform 0.16s ease;

  &.is-rotated {
    transform: rotate(180deg);
  }
}

.tag-picker-drawer {
  padding: 9px 10px;
  border-radius: 11px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
}

.btn-template {
  margin-right: auto;
  height: 36px;
  padding: 0 13px;
  border-radius: 10px;
  border: 1px dashed var(--ht-line-strong);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    border-color: var(--modal-tone, var(--ht-accent));
    color: var(--ht-ink);
  }
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  padding: 16px;
  background: rgba(20, 21, 24, 0.28);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
  overflow-y: auto;
}

.modal-card {
  --modal-tone: var(--ht-money-expense);
  --modal-tone-bg: var(--ht-money-expense-bg);
  --modal-tone-border: rgba(232, 128, 123, 0.42);
  --modal-tone-ring: rgba(232, 128, 123, 0.14);
  --modal-tone-btn-ink: #ffffff;
  --modal-tone-text: var(--ht-money-expense);

  margin: auto;
  width: 100%;
  max-width: 516px;
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  border-radius: var(--ht-radius-xl);
  padding: 18px 20px 18px;
  box-shadow: 0 24px 60px rgba(20, 21, 24, 0.16), 0 2px 8px rgba(20, 21, 24, 0.06);
  display: flex;
  flex-direction: column;

  &--income {
    --modal-tone: var(--ht-money-income);
    --modal-tone-bg: var(--ht-money-income-bg);
    --modal-tone-border: rgba(108, 223, 183, 0.55);
    --modal-tone-ring: rgba(108, 223, 183, 0.18);
    --modal-tone-btn-ink: #0f4734;
    --modal-tone-text: #279c73;
  }

  &--transfer {
    --modal-tone: var(--ht-money-transfer);
    --modal-tone-bg: var(--ht-money-transfer-bg);
    --modal-tone-border: rgba(109, 89, 254, 0.38);
    --modal-tone-ring: rgba(109, 89, 254, 0.12);
    --modal-tone-btn-ink: #ffffff;
    --modal-tone-text: var(--ht-money-transfer);
  }

  &--repay {
    --modal-tone: var(--ht-money-repay);
    --modal-tone-bg: var(--ht-money-repay-bg);
    --modal-tone-border: rgba(76, 164, 255, 0.42);
    --modal-tone-ring: rgba(76, 164, 255, 0.14);
    --modal-tone-btn-ink: #ffffff;
    --modal-tone-text: var(--ht-money-repay);
  }
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 11px;
  border-bottom: 1px solid var(--ht-line);
}

.modal-header__title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;

  h2 {
    margin: 0;
    font-size: 16.5px;
    font-weight: 700;
    color: var(--ht-ink);
  }
}

.modal-header__book {
  padding: 1px 8px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  font-size: 11.5px;
  font-weight: 500;
  color: var(--ht-ink-secondary);
}

.modal-header__actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.shortcut-wrap {
  position: relative;
}

.icon-help {
  width: 28px;
  height: 28px;
  border: 1px solid var(--ht-line);
  border-radius: 8px;
  background: var(--ht-surface);
  color: var(--ht-ink-muted);
  font-size: 12.5px;
  font-weight: 700;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;

  &:hover,
  &.is-open {
    background: var(--ht-surface-subtle);
    border-color: var(--ht-line-strong);
    color: var(--ht-ink);
  }
}

.shortcut-popover {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  width: 210px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  box-shadow: var(--ht-shadow-float);
  z-index: 35;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.shortcut-popover__title {
  font-size: 11px;
  font-weight: 650;
  color: var(--ht-ink-muted);
  padding-bottom: 3px;
  border-bottom: 1px solid var(--ht-line);
}

.shortcut-popover__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  color: var(--ht-ink-secondary);
}

.shortcut-keys {
  display: inline-flex;
  align-items: center;
  gap: 2px;

  kbd {
    padding: 1px 5px;
    border-radius: 4px;
    border: 1px solid var(--ht-line-strong);
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
    font-family: inherit;
    font-size: 10px;
    font-weight: 650;
  }
}

.icon-close {
  width: 28px;
  height: 28px;
  border: 1px solid var(--ht-line);
  border-radius: 8px;
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;

  &:hover {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
  }
}

.modal-form {
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding-top: 12px;
}

.tab-stage {
  min-height: 222px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.category-stage {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.subcat-row {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.subcat-pill {
  height: 26px;
  padding: 0 9px 0 7px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 11.5px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;

  &:hover {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
  }

  &.is-active {
    border-color: var(--modal-tone-border);
    background: var(--modal-tone-bg);
    color: var(--modal-tone-text);
    font-weight: 600;
  }
}

.type-tabs {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
  padding: 4px;
  border-radius: 10px;
  background: var(--ht-surface-subtle);
}

.type-tab {
  height: 31px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--ht-ink-secondary);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;

  &.is-active {
    background: var(--ht-surface);
    font-weight: 650;
    box-shadow: var(--ht-shadow-xs);
  }

  &--expense.is-active {
    color: var(--ht-money-expense);
  }

  &--income.is-active {
    color: var(--ht-money-income);
  }

  &--transfer.is-active {
    color: var(--ht-money-transfer);
  }

  &--repay.is-active {
    color: var(--ht-money-repay);
  }
}

.amount-box {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 14px;
  border-radius: 13px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  transition: border-color 0.16s ease;

  &--expense {
    border-color: rgba(232, 128, 123, 0.35);
    .amount-box__currency,
    .amount-box__input {
      color: var(--ht-money-expense);
    }
  }

  &--income {
    border-color: rgba(108, 223, 183, 0.45);
    .amount-box__currency,
    .amount-box__input {
      color: var(--ht-money-income);
    }
  }

  &--transfer {
    border-color: rgba(109, 89, 254, 0.35);
    .amount-box__currency,
    .amount-box__input {
      color: var(--ht-money-transfer);
    }
  }

  &--repay {
    border-color: rgba(76, 164, 255, 0.35);
    .amount-box__currency,
    .amount-box__input {
      color: var(--ht-money-repay);
    }
  }
}

.amount-box__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.amount-box__tools {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.amount-box__label {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
  font-weight: 500;
}

.keypad-toggle-btn {
  height: 24px;
  padding: 0 8px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
  font-size: 11px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  transition: border-color 0.14s ease, box-shadow 0.14s ease, background 0.14s ease, color 0.14s ease;

  &:hover {
    border-color: var(--ht-line-strong);
    color: var(--ht-ink);
  }

  &.is-active {
    background: var(--modal-tone-bg);
    border-color: var(--modal-tone-border);
    color: var(--modal-tone-text);
  }
}

.currency-pill-wrap {
  position: relative;
}

.currency-pill {
  height: 24px;
  padding: 0 8px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface-subtle);
  color: var(--ht-ink);
  font-size: 11px;
  font-weight: 650;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  transition: border-color 0.14s ease, box-shadow 0.14s ease, background 0.14s ease;

  &:hover {
    border-color: var(--ht-line-strong);
  }

  &.is-open {
    background: var(--modal-tone-bg);
    border-color: var(--modal-tone-border);
    color: var(--modal-tone-text);
    box-shadow: 0 0 0 3px var(--modal-tone-ring);
  }
}

.currency-pill__tag {
  padding: 0 4px;
  border-radius: 4px;
  background: var(--modal-tone-bg);
  color: var(--modal-tone-text);
  font-size: 9.5px;
  font-weight: 700;
}

.currency-pill__chevron {
  color: var(--ht-ink-muted);
  display: inline-flex;
  transition: transform 0.16s ease;

  &.is-rotated {
    transform: rotate(180deg);
    color: var(--modal-tone-text);
  }
}

.currency-popover {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  width: 224px;
  max-height: 220px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  padding: 6px;
  border-radius: 13px;
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  box-shadow: var(--ht-shadow-float);
  z-index: 28;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.currency-option {
  width: 100%;
  padding: 7px 9px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  text-align: left;
  transition: background 0.12s ease;

  &:hover,
  &.is-highlighted {
    background: var(--ht-surface-subtle);
  }

  &.is-selected {
    background: var(--modal-tone-bg);

    &.is-highlighted {
      box-shadow: inset 0 0 0 1px var(--modal-tone-border);
    }

    .currency-option__title {
      color: var(--modal-tone-text);
    }
  }
}

.currency-option__left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.currency-option__symbol {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  font-size: 11px;
  font-weight: 700;
  color: var(--ht-ink);
  display: grid;
  place-items: center;
  flex: none;
}

.currency-option__info {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.currency-option__title {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  font-weight: 650;
  color: var(--ht-ink);
}

.currency-option__base {
  padding: 0 4px;
  border-radius: 4px;
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
  font-size: 10px;
  font-weight: 650;
}

.currency-option__sub {
  font-size: 10.5px;
  color: var(--ht-ink-muted);
}

.amount-box__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 22px;
  font-size: 11px;
  color: var(--ht-ink-secondary);
  white-space: nowrap;
}

.amount-box__rate {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.amount-box__rate-input {
  width: 78px;
  height: 30px;
  padding: 0 6px;
  border: 1px solid var(--ht-line-strong);
  border-radius: 6px;
  background: var(--ht-surface);
  color: var(--ht-ink);
  font-size: 13px;
  appearance: textfield;

  &::-webkit-inner-spin-button,
  &::-webkit-outer-spin-button {
    appearance: none;
    margin: 0;
  }

  &:focus-visible {
    outline: 2px solid var(--modal-tone);
    outline-offset: 1px;
  }
}

.amount-box__converted {
  overflow: hidden;
  text-overflow: ellipsis;
}

.transfer-credit-amount {
  color: var(--ht-money-transfer);
}

.payoff-chip {
  height: 22px;
  padding: 0 8px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid rgba(76, 164, 255, 0.35);
  background: var(--ht-money-repay-bg);
  color: var(--ht-money-repay);
  font-size: 11px;
  font-weight: 650;
  cursor: pointer;
  transition: opacity 0.15s ease;

  &:hover {
    opacity: 0.85;
  }
}

.amount-box__input-row {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.amount-box__currency {
  font-size: 20px;
  font-weight: 650;
}

.amount-box__input {
  width: 100%;
  border: 0;
  outline: none;
  background: transparent;
  font-size: 27px;
  line-height: 1.15;
  font-weight: 700;
  letter-spacing: -0.02em;
  appearance: textfield;
  -moz-appearance: textfield;

  &::-webkit-outer-spin-button,
  &::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  &::placeholder {
    opacity: 0.35;
  }
}

.transfer-flow {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: end;
  gap: 8px;
  padding: 12px;
  border-radius: 12px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
}

.swap-btn {
  width: 34px;
  height: 36px;
  border-radius: 9px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-money-transfer);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: transform 0.18s ease, border-color 0.15s ease, background 0.15s ease;

  svg {
    width: 16px;
    height: 16px;
  }

  &:hover {
    border-color: rgba(109, 89, 254, 0.35);
    background: var(--ht-money-transfer-bg);
  }

  &:active {
    transform: rotate(180deg);
  }
}

.flow-arrow {
  width: 32px;
  height: 36px;
  border-radius: 9px;
  background: var(--ht-money-repay-bg);
  color: var(--ht-money-repay);
  display: grid;
  place-items: center;

  svg {
    width: 16px;
    height: 16px;
  }
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.field-label {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ht-ink-secondary);
}

.category-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.cat-chip {
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 8px;
  border-radius: 9px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 12.5px;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;

  &:hover {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
  }

  &.is-active {
    border-color: var(--modal-tone-border);
    background: var(--modal-tone-bg);
    color: var(--modal-tone-text);
    font-weight: 600;
  }
}

.cat-chip__svg {
  width: 20px;
  height: 20px;
}

.field-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;

  &--single {
    grid-template-columns: minmax(0, 1fr);
  }
}

.text-input {
  height: 36px;
  padding: 0 11px;
  border-radius: 9px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink);
  font-size: 13px;
  outline: none;
  width: 100%;

  &:focus {
    border-color: var(--modal-tone-border);
    box-shadow: 0 0 0 3px var(--modal-tone-ring);
  }
}

.account-picker-wrap {
  position: relative;
}

.account-trigger {
  height: 36px;
  padding: 0 28px 0 10px;
  border-radius: 9px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink);
  font-size: 13px;
  display: flex;
  align-items: center;
  width: 100%;
  cursor: pointer;
  position: relative;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;

  &:hover {
    border-color: var(--ht-line-strong);
  }

  &.is-open {
    border-color: var(--modal-tone-border);
    box-shadow: 0 0 0 3px var(--modal-tone-ring);
  }
}

.account-trigger__main {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.account-trigger__name {
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.account-mini-svg {
  width: 16px;
  height: 16px;
  flex: none;
}

.select-chevron {
  position: absolute;
  right: 9px;
  color: var(--ht-ink-muted);
  pointer-events: none;
  display: inline-flex;
  transition: transform 0.16s ease;

  &.is-rotated {
    transform: rotate(180deg);
    color: var(--modal-tone-text);
  }
}

.account-popover {
  position: absolute;
  left: 0;
  right: auto;
  width: min(244px, 78vw);
  max-height: 236px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  top: calc(100% + 6px);
  padding: 6px;
  border-radius: 13px;
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  box-shadow: var(--ht-shadow-float);
  z-index: 25;
  display: flex;
  flex-direction: column;
  gap: 6px;

  &--right {
    left: auto;
    right: 0;
  }

  &--up {
    top: auto;
    bottom: calc(100% + 6px);
  }
}

.account-popover__group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.account-popover__group-title {
  padding: 2px 9px 3px;
  font-size: 10.5px;
  font-weight: 650;
  color: var(--ht-ink-muted);
}

.account-option {
  width: 100%;
  padding: 7px 9px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--ht-ink);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  text-align: left;
  transition: background 0.12s ease;

  &:hover,
  &.is-highlighted {
    background: var(--ht-surface-subtle);
  }

  &.is-selected {
    background: var(--modal-tone-bg);

    &.is-highlighted {
      box-shadow: inset 0 0 0 1px var(--modal-tone-border);
    }

    .account-option__name {
      color: var(--modal-tone-text);
      font-weight: 650;
    }
  }
}

.account-option__left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.account-option__icon {
  width: 26px;
  height: 26px;
  flex: none;
  border-radius: 7px;
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  display: grid;
  place-items: center;
}

.account-option__info {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.2;
}

.account-option__name {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ht-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.account-option__remark {
  font-size: 11px;
  color: var(--ht-ink-muted);
  margin-top: 1px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.account-option__check {
  color: var(--modal-tone-text);
  flex: none;
  display: inline-flex;
}

/* 定制日历触发器与弹出层 */
.date-picker-wrap {
  position: relative;
}

.date-trigger {
  height: 36px;
  padding: 0 10px 0 11px;
  border-radius: 9px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink);
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;

  &:hover {
    border-color: var(--ht-line-strong);
  }

  &.is-open {
    border-color: var(--modal-tone-border);
    box-shadow: 0 0 0 3px var(--modal-tone-ring);
  }
}

.date-trigger__text {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
}

.date-tag {
  font-size: 10.5px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: var(--ht-radius-pill);
  background: var(--modal-tone-bg);
  color: var(--modal-tone-text);
}

.date-trigger__icon {
  color: var(--ht-ink-muted);
  flex: none;
  display: inline-flex;
}

.date-popover {
  position: absolute;
  left: 0;
  bottom: calc(100% + 8px);
  width: 264px;
  padding: 12px;
  border-radius: 14px;
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  box-shadow: var(--ht-shadow-float);
  z-index: 20;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.dp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.dp-title {
  font-size: 13px;
  font-weight: 650;
  color: var(--ht-ink);
}

.dp-nav {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  display: grid;
  place-items: center;
  cursor: pointer;

  &:hover {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
  }
}

.dp-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  font-size: 11px;
  color: var(--ht-ink-muted);
  font-weight: 500;
}

.dp-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}

.dp-cell {
  height: 30px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--ht-ink);
  font-size: 12px;
  font-weight: 500;
  display: grid;
  place-items: center;
  cursor: pointer;
  padding: 0;
  transition: background 0.12s ease, color 0.12s ease, border-color 0.12s ease;

  &:hover {
    background: var(--ht-surface-subtle);
  }

  &.is-outside {
    color: #c7c9cf;
  }

  &.is-today {
    border-color: var(--modal-tone-border);
    background: var(--modal-tone-bg);
    color: var(--modal-tone-text);
    font-weight: 700;
  }

  &.is-focused {
    border-color: var(--modal-tone);
    box-shadow: 0 0 0 2px var(--modal-tone-ring);
    color: var(--ht-ink);
    font-weight: 650;
  }

  &.is-selected {
    background: var(--modal-tone);
    border-color: var(--modal-tone);
    color: var(--modal-tone-btn-ink);
    font-weight: 700;
  }
}

.dp-footer {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  padding-top: 8px;
  border-top: 1px solid var(--ht-line);
}

.dp-quick {
  height: 26px;
  border-radius: 7px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;

  &:hover {
    color: var(--ht-ink);
    background: var(--ht-surface-hover);
  }

  &--today {
    border-color: var(--modal-tone-border);
    background: var(--modal-tone-bg);
    color: var(--modal-tone-text);
    font-weight: 600;

    &:hover {
      filter: brightness(0.96);
    }
  }
}

.modal-footer {
  padding-top: 12px;
  border-top: 1px solid var(--ht-line);
  display: flex;
  align-items: center;
  gap: 10px;

  .btn-secondary {
    min-width: 82px;
    padding: 0 16px;
    flex: none;
  }

  .btn-submit {
    flex: 1;
    min-width: 112px;
  }
}

.btn-secondary {
  height: 36px;
  border-radius: 10px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
  }
}

.btn-submit {
  height: 36px;
  border-radius: 10px;
  border: 0;
  background: var(--modal-tone);
  color: var(--modal-tone-btn-ink);
  font-size: 13.5px;
  font-weight: 650;
  cursor: pointer;
  transition: filter 0.15s ease, background 0.18s ease, color 0.18s ease;

  &:hover {
    filter: brightness(0.94);
  }
}

.modal-pop-enter-active,
.modal-pop-leave-active {
  transition: opacity 0.18s ease;

  .modal-card {
    transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;
  }
}

.modal-pop-enter-from,
.modal-pop-leave-to {
  opacity: 0;

  .modal-card {
    opacity: 0;
    transform: translateY(10px) scale(0.97);
  }
}

.tag-clear-btn {
  height: 26px;
  padding: 0 8px;
  border: 0;
  border-radius: var(--ht-radius-pill);
  background: transparent;
  color: var(--ht-ink-muted);
  font-size: 11px;
  cursor: pointer;

  &:hover {
    background: var(--ht-surface);
    color: var(--ht-ink);
  }
}

.tag-picker-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tag-pill {
  height: 26px;
  padding: 0 9px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 11.5px;
  font-weight: 550;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;

  &:hover {
    border-color: var(--ht-line-strong);
    color: var(--ht-ink);
  }

  &.is-active {
    border-color: color-mix(in srgb, var(--tag-color) 50%, transparent);
    background: color-mix(in srgb, var(--tag-color) 13%, #ffffff);
    color: var(--tag-color);
    font-weight: 650;
  }
}

.tag-pill__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--tag-color);
  flex: none;
}

.keypad-slide-enter-active,
.keypad-slide-leave-active {
  transition: opacity 0.16s ease, transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: top center;
}

.keypad-slide-enter-from,
.keypad-slide-leave-to {
  opacity: 0;
  transform: translateY(-4px) scaleY(0.96);
}

.picker-pop-enter-active,
.picker-pop-leave-active {
  transition: opacity 0.14s ease, transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);
}

.picker-pop-enter-from,
.picker-pop-leave-to {
  opacity: 0;
  transform: translateY(4px) scale(0.98);
}

@media (max-width: 640px) {
  .shortcut-wrap {
    display: none;
  }
}

@media (max-width: 520px) {
  .modal-backdrop {
    padding: 10px;
  }

  .modal-card {
    padding: 16px;
  }

  .category-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .tab-stage {
    min-height: 248px;
  }

  .field-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .transfer-flow {
    grid-template-columns: minmax(0, 1fr);
  }

  .swap-btn,
  .flow-arrow {
    justify-self: center;
  }
}

@media (max-width: 560px) {
  .modal-backdrop {
    padding: 0;
    align-items: flex-end;
  }

  .modal-card {
    margin: 0;
    max-width: none;
    max-height: 92vh;
    overflow-y: auto;
    border-radius: 20px 20px 0 0;
    padding-bottom: calc(18px + env(safe-area-inset-bottom));
  }
}
</style>

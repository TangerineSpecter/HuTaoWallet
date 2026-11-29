import { defineStore } from "pinia";

export const store = defineStore("store", {
	state: () => {
		return {
			piniaMsg: "hello pinia",
			name: "pinia"
		};
	},
	getters: {},
	actions: {
		setName(data: string) {
			this.name = data;
		}
	},
});

export const store1 = defineStore("store1", {
	state: () => {
		return {
			piniaMsg: "hello pinia",
			name: "pinia"
		};
	},
	getters: {},
	actions: {
		setName(data: string) {
			this.name = data;
		}
	},
});
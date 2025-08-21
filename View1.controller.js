sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel",
	"sap/ui/core/UIComponent",
	"sap/ui/core/Fragment",
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",
	"sap/m/MessageBox",
	"com/neom/payroll/Payroll_App/utils/Utils"
], function (Controller, JSONModel, Router, Fragment, Filter, FilterOperator, MessageBox, Utils) {

	return Controller.extend("com.neom.payroll.Payroll_App.controller.View1", {

		onInit: function () {
			const oView = this.getView(),
				oOwnerComponent = this.getOwnerComponent(),
				oAppModel = oOwnerComponent.getModel("appModel"),
				oRouter = sap.ui.core.UIComponent.getRouterFor(this),
				sUserEmail = sap.ushell.Container.getService("UserInfo").getEmail(),
				// sUserEmail = "RAJESH.SALAPU@NEOM.COM", //Test Email
				// sUserEmail = "ANURAG.KHARPATE@NEOM.COM", //Test Email
				// sUserEmail = "SAGAR.DHUMAL@NEOM.COM", //Test Email
				// sUserEmail = "samanth.govindreddy@neom.com".toUpperCase(), //Test Email
				oData = {
					busy: {
						page: true,
						payrollArea: true,
						sector: true,
						vendor: true,
						goButton: true
					},
					visible: {
						sector: false,
						vendor: false
					},
					valueState: {
						payrollArea: "None",
						sector: "None",
						vendor: "None",
						payrollPeriod: "None"
					},
					valueStateText: {
						payrollArea: "",
						sector: "",
						vendor: "",
						payrollPeriod: ""
					},
					enabled: {
						withdrawal: false,
						sendForApproval: false,
						initiatePayment: false,
						accept: false,
						reject: false
					},
					userEmail: sUserEmail ? sUserEmail.toUpperCase() : ""
				};
			oOwnerComponent.setModel(new JSONModel(oData));
			this.oModel = oOwnerComponent;
			Utils.request(oAppModel, "read", "/GetUserRoleSet", undefined, {
				filters: [
					new Filter("Id", FilterOperator.EQ, this.oModel.getModel().getProperty("/userEmail"))
				]
			}).then(function (oCheckUserRes) {
				if (oCheckUserRes.results.length > 0 && oCheckUserRes.results[0].Manager === 'X') {
					this.oModel.getModel().setProperty("/bIsManager", true);
					this._getManagerData();
				} else {
					this.oModel.getModel().setProperty("/bIsManager", false);
					this._getApproverData();
				}
			}.bind(this)).catch(function (oError) {
				console.error(oError);
				MessageBox.error("Unable to get user role!");
			});
			Utils.request(oAppModel, "read", "/ReqStatusDescrSet").then(function (oWorkflowStatusRes) {
				this.oModel.getModel().setProperty("/statusDescription", oWorkflowStatusRes.results);
			}.bind(this)).catch(function (oError) {
				console.error(oError);
			});
			// this.busyPageCount = 3;
			oRouter.getRoute("Home").attachPatternMatched(this._onRouteMatch, this);
			oAppModel.attachBatchRequestCompleted(function (oEvent) {
				if (oEvent.getParameters("success")) {
					const oSelectSector = oView.byId("sector"),
						oSelectVendor = oView.byId("vendor");
					// this.busyPageCount--;
					// if (this.busyPageCount <= 0)
					// 	this.oModel.getModel().setProperty("/busy/page", false);
					this.oModel.getModel().setProperty("/busy/payrollArea", false);
					this.oModel.getModel().setProperty("/busy/vendor", false);
					this.oModel.getModel().setProperty("/busy/sector", false);
					this.oModel.getModel().setProperty("/busy/goButton", false);
					if (oSelectSector && oSelectSector.getBinding("items") && oSelectSector.getBinding("items").aKeys.length > 0 && oSelectVendor &&
						oSelectVendor.getBinding("items") && oSelectVendor.getBinding("items").aKeys
							.length > 0) {
						this.oModel.getModel().setProperty("/visible/sector", true);
						this.oModel.getModel().setProperty("/visible/vendor", true);
					} else {
						this.oModel.getModel().setProperty("/visible/sector", false);
						this.oModel.getModel().setProperty("/visible/vendor", false);
						this.oModel.getModel().setProperty("/sector");
						this.oModel.getModel().setProperty("/vendor");
					}
				}
			}.bind(this));
		},

		_onRouteMatch: function () {
			this.oModel.getModel().setProperty("/busy/page", true);
			if (this.oModel.getModel().getProperty("/bIsManager"))
				this._getManagerData(true);
			else
				this._getApproverData(true);
		},

		onAfterRendering: function () {
			if (this.oModel.getModel().getProperty("/userEmail")) {
				const oView = this.getView(),
					oSelectPayrollArea = oView.byId("payrollArea"),
					aFilters = [];
				aFilters.push(new Filter("Manager", FilterOperator.EQ, this.oModel.getModel().getProperty("/userEmail")));
				oSelectPayrollArea.getBinding("items").filter(aFilters, sap.ui.model.FilterType.Application);
				let sectorDialog,
					vendorDialog;
				if (!this._sectorValueHelpDialog) {
					sectorDialog = Fragment.load({
						id: oView.getId(),
						name: "com.neom.payroll.Payroll_App.view.fragments.SectorValueHelp",
						controller: this
					});
				}
				if (!this._vendorValueHelpDialog) {
					vendorDialog = Fragment.load({
						id: oView.getId(),
						name: "com.neom.payroll.Payroll_App.view.fragments.VendorValueHelp",
						controller: this
					});
				}
				Promise.all([sectorDialog, vendorDialog]).then(function ([oValueHelpSectorDialog, oValueHelpVendorDialog]) {
					oView.addDependent(oValueHelpSectorDialog);
					oView.addDependent(oValueHelpVendorDialog);
					this._sectorValueHelpDialog = oValueHelpSectorDialog;
					this._vendorValueHelpDialog = oValueHelpVendorDialog;
					this.oModel.getModel().setProperty("/busy/page", false);
				}.bind(this)).catch(function (oError) {
					console.error(oError);
					this.oModel.getModel().setProperty("/busy/page", false);
				}.bind(this));
			} else
				MessageBox.error("User email not available");
		},

		_getManagerData: function (bBusy) {
			const oAppModel = this.getOwnerComponent().getModel("appModel"),
				oPendingReq = Utils.request(oAppModel, "read", "/RequestorReqsSet", undefined, {
					filters: [
						new Filter("ZcreatedBy", FilterOperator.EQ, this.oModel.getModel().getProperty("/userEmail"))
					]
				}),
				oApprovedReq = Utils.request(oAppModel, "read", "/RequestorCompleReqsSet", undefined, {
					filters: [
						new Filter("ZcreatedBy", FilterOperator.EQ, this.oModel.getModel().getProperty("/userEmail"))
					]
				});
			Promise.all([oPendingReq, oApprovedReq]).then(function ([oPendingReqRes,
				oApprovedReqRes
			]) {
				this._replaceStatusWithDescription(oPendingReqRes.results);
				this._replaceStatusWithDescription(oApprovedReqRes.results);
				this.oModel.getModel().setProperty("/PendingRequests", oPendingReqRes.results);
				this.oModel.getModel().setProperty("/ApprovedRequests", oApprovedReqRes.results);
				if (bBusy)
					this.oModel.getModel().setProperty("/busy/page", false);
			}.bind(this)).catch(function (oError) {
				console.error(oError);
				MessageBox.error("Unable to fetch requests!");
			});
		},

		_getApproverData: function (bBusy) {
			const oAppModel = this.getOwnerComponent().getModel("appModel"),
				oPendingReq = Utils.request(oAppModel, "read", "/PendingReqSet", undefined, {
					filters: [
						new Filter("Zapprover", FilterOperator.EQ, this.oModel.getModel().getProperty("/userEmail"))
					]
				}),
				oApprovedReq = Utils.request(oAppModel, "read", "/ApprovedReqSet", undefined, {
					filters: [
						new Filter("Zapprover", FilterOperator.EQ, this.oModel.getModel().getProperty("/userEmail"))
					]
				});
			Promise.all([oPendingReq, oApprovedReq]).then(function ([oPendingReqRes,
				oApprovedReqRes
			]) {
				this._replaceStatusWithDescription(oPendingReqRes.results);
				this._replaceStatusWithDescription(oApprovedReqRes.results);
				this.oModel.getModel().setProperty("/PendingRequests", oPendingReqRes.results);
				this.oModel.getModel().setProperty("/ApprovedRequests", oApprovedReqRes.results);
				if (bBusy)
					this.oModel.getModel().setProperty("/busy/page", false);
			}.bind(this)).catch(function (oError) {
				console.error(oError);
				MessageBox.error("Unable to get approver requests!");
			});
		},

		_replaceStatusWithDescription: function (aRequests) {
			const aStatusDescriptions = this.oModel.getModel().getProperty("/statusDescription");
			aRequests.forEach(oItem =>
				aStatusDescriptions.every(oStatus => {
					if (oStatus.Value === oItem.ZreqStat || oStatus.Value === oItem.Zreq_stat) {
						oItem.ZreqStat = oStatus.Description
						return false;
					}
					return true;
				}))
		},

		handleChange: function (oEvent) {
			const oSource = oEvent.getSource(),
				sName = oSource.getName(),
				oView = this.getView();
			let sSelectedKey;
			switch (sName) {
				case "payrollArea":
					sSelectedKey = oSource.getSelectedKey();
					this.oModel.getModel().setProperty("/payrollArea", sSelectedKey);
					this.oModel.getModel().setProperty("/busy/sector", true);
					this.oModel.getModel().setProperty("/busy/vendor", true);
					const oSelectSector = oView.byId("sector"),
						oSelectVendor = oView.byId("vendor"),
						aFilters = [];
					aFilters.push(new Filter("Parea", FilterOperator.EQ, sSelectedKey));
					// this.busyPageCount++;
					oSelectSector.getBinding("items").filter(aFilters, sap.ui.model.FilterType.Application);
					oSelectVendor.getBinding("items").filter(aFilters, sap.ui.model.FilterType.Application);
					this.oModel.getModel().setProperty("/valueState/payrollArea", "None");
					this.oModel.getModel().setProperty("/valueStateText/payrollArea", "");
					break;
				case "payrollPeriod":
					sSelectedKey = oSource.getValue();
					this.oModel.getModel().setProperty("/payrollPeriod", sSelectedKey);
					this.oModel.getModel().setProperty("/valueState/payrollPeriod", "None");
					this.oModel.getModel().setProperty("/valueStateText/payrollPeriod", "");
					break;
				default:
					console.error("Invalid field");
			}
		},

		onSearch: function (oEvent) {
			const sId = oEvent.getSource().getId(),
				sValue = oEvent.getParameter("value"),
				oBinding = oEvent.getParameter("itemsBinding"),
				aFilters = [];
			if (sId.includes("sector"))
				aFilters.push(new Filter({
					filters: [
						new Filter({
							path: 'Sector',
							operator: FilterOperator.Contains,
							value1: sValue
						}),
						new Filter({
							path: 'SectorDes',
							operator: FilterOperator.Contains,
							value1: sValue
						})
					],
					and: false
				}));
			else if (sId.includes("vendor"))
				aFilters.push(new Filter({
					filters: [
						new Filter({
							path: 'Vdsk1',
							operator: FilterOperator.Contains,
							value1: sValue
						}),
						new Filter({
							path: 'Descr',
							operator: FilterOperator.Contains,
							value1: sValue
						})
					],
					and: false
				}));
			oBinding.filter(aFilters);
		},

		onPressNavigation: function (oEvent) {
			const oRecord = oEvent.getSource().getBindingContext().getObject();
			this.oModel.getModel().setProperty("/payrollArea", oRecord.Abkrs);
			this.oModel.getModel().setProperty("/payrollPeriod", oRecord.ZpayPeriod);
			this._handleNavigate(true);
		},

		onPressGo: function () {
			const oPayrollArea = this.getView().byId("payrollArea"),
				oPayrollPeriod = this.getView().byId("payrollPeriod");
			this.oModel.getModel().setProperty("/payrollArea", oPayrollArea.getSelectedKey());
			this.oModel.getModel().setProperty("/payrollPeriod", oPayrollPeriod.getValue());
			this._handleNavigate(false);
		},

		_handleNavigate: function (bNav) {
			this.oModel.getModel().setProperty("/busy/page", true);
			this.oModel.getModel().setProperty("/busy/goButton", true);
			const oOwnerComponent = this.getOwnerComponent(),
				oAppModel = oOwnerComponent.getModel("appModel"),
				oData = this.oModel.getModel().getData();
			let oDataSet, oSendApproval, oInitiatePayment, oAcceptReject, oWithdrawal, oPendingWith, oApprovers, oLockedEmps,
				oMeritEmps, oNewJoiners, oPromos, oPayrollArea;
			if (this.oModel.getModel().getProperty("/visible/sector") && this.oModel.getModel().getProperty("/visible/vendor")) {
				if (this._validateInputs(true)) {
					oDataSet = Utils.request(oAppModel, "read", "/PayrollVendorSet", undefined, {
						filters: [
							// new Filter("Abkrs", FilterOperator.EQ, oData.payrollArea),
							// new Filter("Zpay_period", FilterOperator.EQ, oData.payrollPeriod),
							new Filter("Zsector", FilterOperator.EQ, oData.sector),
							new Filter("Zvendor", FilterOperator.EQ, oData.vendor)
						]
					});
					oSendApproval = Utils.request(oAppModel, "create", "/Wf_ReqSet", {
						"Parea": oData.payrollArea,
						"Apptype": "2",
						"Payperiod": oData.payrollPeriod,
						"Sector": oData.sector,
						"Vendor": oData.vendor,
						"Status": ""
					});
					oInitiatePayment = Utils.request(oAppModel, "read", "/InitiatePaymentSet", undefined, {
						filters: [
							new Filter("Parea", FilterOperator.EQ, oData.payrollArea),
							new Filter("PayrollPeriod", FilterOperator.EQ, oData.payrollPeriod),
							new Filter("Sector", FilterOperator.EQ, oData.sector),
							new Filter("Vendor", FilterOperator.EQ, oData.vendor),
							new Filter("InitPayment", FilterOperator.EQ, "")
						]
					});
					oAcceptReject = Utils.request(oAppModel, "read", "/ApproveRejectButtonSet", undefined, {
						filters: [
							new Filter("Parea", FilterOperator.EQ, oData.payrollArea),
							new Filter("Payrollperiod", FilterOperator.EQ, oData.payrollPeriod),
							new Filter("Emailid", FilterOperator.EQ, oData.userEmail)
						]
					});
					oWithdrawal = Utils.request(oAppModel, "read", "/WithdrawSet", undefined, {
						filters: [
							new Filter("Parea", FilterOperator.EQ, oData.payrollArea),
							new Filter("Payrollperiod", FilterOperator.EQ, oData.payrollPeriod),
							new Filter("Manager", FilterOperator.EQ, oData.userEmail)
						]
					});
					Promise.all([oDataSet, oSendApproval, oInitiatePayment, oAcceptReject, oWithdrawal]).then(function ([oDataSetRes,
						oSendApprovalRes,
						oInitiatePaymentRes, oAcceptRejectRes, oWithdrawalRes
					]) {
						if (oSendApprovalRes.Status === "Already Sent" || oSendApprovalRes.Status === "Sent")
							this.oModel.getModel().setProperty("/enabled/sendForApproval", false);
						else
							this.oModel.getModel().setProperty("/enabled/sendForApproval", true);
						if (oInitiatePaymentRes.results[0].InitPayment === "X")
							this.oModel.getModel().setProperty("/enabled/initiatePayment", true);
						else
							this.oModel.getModel().setProperty("/enabled/initiatePayment", false);
						if (oWithdrawalRes.results[0].Enablebutton === "X")
							this.oModel.getModel().setProperty("/enabled/withdrawal", true);
						else
							this.oModel.getModel().setProperty("/enabled/withdrawal", false);
						if (oAcceptRejectRes.results[0].EnableButton === "X") {
							this.oModel.getModel().setProperty("/enabled/accept", true);
							this.oModel.getModel().setProperty("/enabled/reject", true);
						} else {
							this.oModel.getModel().setProperty("/enabled/accept", false);
							this.oModel.getModel().setProperty("/enabled/reject", false);
						}
						this.oModel.getModel().setProperty("/VendorData", oDataSetRes.results[0]);
						Router.getRouterFor(this).navTo("Vendor");
					}.bind(this)).catch(function (oError) {
						console.error(oError);
						this.oModel.getModel().setProperty("/busy/goButton", false);
						this.oModel.getModel().setProperty("/busy/page", false);
						MessageBox.error("Unable to fetch payroll!");
					}.bind(this));
				} else {
					this.oModel.getModel().setProperty("/busy/goButton", false);
					this.oModel.getModel().setProperty("/busy/page", false);
				}
			} else if (this._validateInputs(false)) {
				Utils.request(oAppModel, "read", "/FTEDataSet", undefined, {
					filters: [
						new Filter("Abkrs", FilterOperator.EQ, oData.payrollArea),
						new Filter("Zpay_period", FilterOperator.EQ, oData.payrollPeriod),
						new Filter("Zcreated_by", FilterOperator.EQ, oData.userEmail),
						new Filter("Zcomments", FilterOperator.EQ, bNav ? '' : 'CreateNew')
					]
				}).then(function (oDataSetRes) {
					if (oDataSetRes.results.length === 0 || oDataSetRes.results[0].zreq_stat === "9") {
						this.oModel.getModel().setProperty("/busy/goButton", false);
						this.oModel.getModel().setProperty("/busy/page", false);
						sap.m.MessageBox.error("Payroll is locked!");
					} else {
						oSendApproval = Utils.request(oAppModel, "create", "/Wf_ReqSet", {
							"Parea": oData.payrollArea,
							"Apptype": "1",
							"Payperiod": oData.payrollPeriod,
							"Status": ""
						});
						// (Parea='${oData.payrollArea}',PayrollPeriod='${oData.payrollPeriod}')
						oInitiatePayment = Utils.request(oAppModel, "read", "/InitiatePaymentSet", undefined, {
							filters: [
								new Filter("Parea", FilterOperator.EQ, oData.payrollArea),
								new Filter("PayrollPeriod", FilterOperator.EQ, oData.payrollPeriod),
								new Filter("InitPayment", FilterOperator.EQ, "")
							]
						});
						oAcceptReject = Utils.request(oAppModel, "read", "/ApproveRejectButtonSet", undefined, {
							filters: [
								new Filter("Parea", FilterOperator.EQ, oData.payrollArea),
								new Filter("Payrollperiod", FilterOperator.EQ, oData.payrollPeriod),
								new Filter("Emailid", FilterOperator.EQ, oData.userEmail)
							]
						});
						oWithdrawal = Utils.request(oAppModel, "read", "/WithdrawSet", undefined, {
							filters: [
								new Filter("Parea", FilterOperator.EQ, oData.payrollArea),
								new Filter("Payrollperiod", FilterOperator.EQ, oData.payrollPeriod),
								new Filter("Manager", FilterOperator.EQ, oData.userEmail)
							]
						});
						oPendingWith = Utils.request(oAppModel, "read", "/PendingWithSet", undefined, {
							filters: [
								new Filter("Parea", FilterOperator.EQ, oData.payrollArea),
								new Filter("Payrollperiod", FilterOperator.EQ, oData.payrollPeriod),
								new Filter("Requestor", FilterOperator.EQ, oData.userEmail)
							]
						});
						oApprovers = Utils.request(oAppModel, "read", "/ApproverListSet", undefined, {
							filters: [
								new Filter("Abkrs", FilterOperator.EQ, oData.payrollArea),
								new Filter("Zlevel", FilterOperator.EQ, 0)
							]
						});
						oLockedEmps = Utils.request(oAppModel, "read", "/LockedEmpSet", undefined, {
							filters: [
								new Filter("Abkrs", FilterOperator.EQ, oData.payrollArea),
								new Filter("ZpayPeriod", FilterOperator.EQ, oData.payrollPeriod)
							]
						});
						oMeritEmps = Utils.request(oAppModel, "read", "/MeritEmpSet", undefined, {
							filters: [
								new Filter("Abkrs", FilterOperator.EQ, oData.payrollArea),
								new Filter("ZpayPeriod", FilterOperator.EQ, oData.payrollPeriod)
							]
						});
						oNewJoiners = Utils.request(oAppModel, "read", "/NewJoinerEmpSet", undefined, {
							filters: [
								new Filter("Abkrs", FilterOperator.EQ, oData.payrollArea),
								new Filter("ZpayPeriod", FilterOperator.EQ, oData.payrollPeriod)
							]
						});
						oPromos = Utils.request(oAppModel, "read", "/PromotedEmpSet", undefined, {
							filters: [
								new Filter("Abkrs", FilterOperator.EQ, oData.payrollArea),
								new Filter("ZpayPeriod", FilterOperator.EQ, oData.payrollPeriod)
							]
						});
						oPayrollArea = Utils.request(oAppModel, "read", "/PAreaSet", undefined, {
							filters: [
								new Filter("Abkrs", FilterOperator.EQ, oData.payrollArea),
								new Filter("Manager", FilterOperator.EQ, oData.userEmail)
							]
						});
						Promise.all([oSendApproval, oInitiatePayment, oAcceptReject, oWithdrawal, oPendingWith, oApprovers,
							oLockedEmps, oMeritEmps, oNewJoiners, oPromos, oPayrollArea
						]).then(
							function (
								[oSendApprovalRes, oInitiatePaymentRes, oAcceptRejectRes, oWithdrawalRes, oPendingWithRes, oApproversRes, oLockedEmpsRes,
									oMeritEmpsRes, oNewJoinersRes, oPromosRes, oPayrollAreaRes
								]) {
								if (oSendApprovalRes.Status === "Already Sent" || oSendApprovalRes.Status === "Sent")
									this.oModel.getModel().setProperty("/enabled/sendForApproval", false);
								else
									this.oModel.getModel().setProperty("/enabled/sendForApproval", true);
								if (oInitiatePaymentRes.results[0].InitPayment === "X")
									this.oModel.getModel().setProperty("/enabled/initiatePayment", true);
								else
									this.oModel.getModel().setProperty("/enabled/initiatePayment", false);
								if (oWithdrawalRes.results[0].Enablebutton === "X")
									this.oModel.getModel().setProperty("/enabled/withdrawal", true);
								else
									this.oModel.getModel().setProperty("/enabled/withdrawal", false);
								if (oAcceptRejectRes.results[0].EnableButton === "X") {
									this.oModel.getModel().setProperty("/enabled/accept", true);
									this.oModel.getModel().setProperty("/enabled/reject", true);
								} else {
									this.oModel.getModel().setProperty("/enabled/accept", false);
									this.oModel.getModel().setProperty("/enabled/reject", false);
								}
								const oDataFTE = oDataSetRes.results[0],
									aWorkflowStatus = this.oModel.getModel().getProperty("/statusDescription").filter(oStatus => oStatus.Value === oDataFTE.Zreq_stat);
								// let iChange = (parseFloat(oDataFTE.Ztot_salcur_mnth) - parseFloat(oDataFTE.Ztot_salpre_mnth)) * (100.0 / parseFloat(oDataFTE.Ztot_salcur_mnth));
								// if (parseFloat(oDataFTE.Ztot_salcur_mnth) == 0)
								// 	iChange = 0;
								oDataFTE.Zreq_stat = aWorkflowStatus[0].Description;
								// oDataFTE.Ztot_salcur_mnth_chnge = iChange >= 0 ? '+' + iChange.toFixed(2) : iChange.toFixed(2);
								oDataFTE.pendingWith = oPendingWithRes.results[0].Pendingid ? " - " + oPendingWithRes.results[0].Pendingid : "";
								this._bindChartData(oDataSetRes.results[0]);
								this.oModel.getModel().setProperty("/payrollPeriodFormatted", Utils.formatPeriod(this.oModel.getModel().getProperty("/payrollPeriod")));
								oDataFTE.listApprovers = oApproversRes.results;
								oDataFTE.lockedEmployees = oLockedEmpsRes.results;
								oDataFTE.meritEmployees = oMeritEmpsRes.results;
								oDataFTE.newJoiners = oNewJoinersRes.results;
								oDataFTE.promotions = oPromosRes.results;
								oDataFTE.Zcomments = this._commentsToArray(oDataFTE.Zcomments);
								this.oModel.getModel().setProperty("/FTEData", oDataFTE);
								this.oModel.getModel().setProperty("/payrollAreaDesc", oPayrollAreaRes.results[0].Atext);
								Router.getRouterFor(this).navTo("FTE");
							}.bind(this)).catch(function (oError) {
								console.error(oError);
								this.oModel.getModel().setProperty("/busy/goButton", false);
								this.oModel.getModel().setProperty("/busy/page", false);
								MessageBox.error("Unable to fetch payroll!");
							}.bind(this));
					}
				}.bind(this)).catch(function (oError) {
					console.error(oError);
					this.oModel.getModel().setProperty("/busy/goButton", false);
					this.oModel.getModel().setProperty("/busy/page", false);
					MessageBox.error("Unable to fetch payroll!");
				}.bind(this));
				// (Parea='${oData.payrollArea}',Payperiod='${oData.payrollPeriod}',Apptype='1')
			} else {
				this.oModel.getModel().setProperty("/busy/goButton", false);
				this.oModel.getModel().setProperty("/busy/page", false);
			}
		},

		_commentsToArray: function (sComments) {
			if (sComments) {
				const aTempComments = sComments.split("@#"),
					aComments = aTempComments.map(sComment => {
						const nIndex = sComment.indexOf(": ");
						return ({
							Zcommenter: sComment.substr(0, nIndex),
							Zcomment: sComment.substr(nIndex + 2)
						})
					});
				return aComments;
			} else return [];
		},

		_bindChartData: function (oData) {
			const oChartData = {
				empCurrency: [{
					currency: "AED",
					value: oData.Zemp_bnk_acc_aed
				}, {
					currency: "SAR",
					value: oData.Zemp_bnk_acc_sar
				}, {
					currency: "USD",
					value: oData.Zemp_bnk_acc_usd
				}],
				staffSalaryDistribution: [{
					currency: "SAR",
					lastMonthValue: oData.Zsal_staff_pre_sar,
					currMonthValue: oData.Zsal_staff_cur_sar
				}, {
					currency: "USD",
					lastMonthValue: oData.Zsal_staff_pre_usd,
					currMonthValue: oData.Zsal_staff_cur_usd
				}, {
					currency: "AED",
					lastMonthValue: oData.Zsal_staff_pre_aed,
					currMonthValue: oData.Zsal_staff_cur_aed
				}],
				execSalaryDistribution: [{
					currency: "SAR",
					lastMonthValue: oData.Zsal_exec_pre_sar,
					currMonthValue: oData.Zsal_exec_cur_sar
				}, {
					currency: "USD",
					lastMonthValue: oData.Zsal_exec_pre_usd,
					currMonthValue: oData.Zsal_exec_cur_usd
				}, {
					currency: "AED",
					lastMonthValue: oData.Zsal_exec_pre_aed,
					currMonthValue: oData.Zsal_exec_cur_aed
				}],
				salary: [{
					month: "Jan",
					value: oData.Zsal_jan
				}, {
					month: "Feb",
					value: oData.Zsal_feb
				}, {
					month: "Mar",
					value: oData.Zsal_mar
				}, {
					month: "Apr",
					value: oData.Zsal_apr
				}, {
					month: "May",
					value: oData.Zsal_may
				}, {
					month: "Jun",
					value: oData.Zsal_jun
				}, {
					month: "Jul",
					value: oData.Zsal_jul
				}, {
					month: "Aug",
					value: oData.Zsal_aug
				}, {
					month: "Sep",
					value: oData.Zsal_sep
				}, {
					month: "Oct",
					value: oData.Zsal_oct
				}, {
					month: "Nov",
					value: oData.Zsal_nov
				}, {
					month: "Dec",
					value: oData.Zsal_dec
				}]
			}
			this.oModel.getModel().setProperty("/FTEChartData", oChartData);
		},

		_validateInputs: function (bVendor) {
			let bValidated = true;
			if (!this.oModel.getModel().getProperty("/payrollArea")) {
				bValidated = false;
				this.oModel.getModel().setProperty("/valueState/payrollArea", "Error");
				this.oModel.getModel().setProperty("/valueStateText/payrollArea", "Mandatory field cannot be empty!");
			}
			if (bVendor && !this.oModel.getModel().getProperty("/sector")) {
				bValidated = false;
				this.oModel.getModel().setProperty("/valueState/sector", "Error");
				this.oModel.getModel().setProperty("/valueStateText/sector", "Mandatory field cannot be empty!");
			}
			if (bVendor && !this.oModel.getModel().getProperty("/vendor")) {
				bValidated = false;
				this.oModel.getModel().setProperty("/valueState/vendor", "Error");
				this.oModel.getModel().setProperty("/valueStateText/vendor", "Mandatory field cannot be empty!");
			}
			if (!this.oModel.getModel().getProperty("/payrollPeriod")) {
				bValidated = false;
				this.oModel.getModel().setProperty("/valueState/payrollPeriod", "Error");
				this.oModel.getModel().setProperty("/valueStateText/payrollPeriod", "Mandatory field cannot be empty!");
			}
			return bValidated;
		},

		onValueHelpRequest: function (oEvent) {
			const sName = oEvent.getSource().getProperty("name");
			switch (sName) {
				case "sector":
					this._sectorValueHelpDialog.open();
					break;
				case "vendor":
					this._vendorValueHelpDialog.open();
					break;
				default:
					console.error("Invalid value help");
			}
		},

		onValueHelpDialogSelect: function (oEvent) {
			const sId = oEvent.getSource().getId(),
				oSelectedItem = oEvent.getParameter("selectedItem");
			if (sId.includes("sector")) {
				this.oModel.getModel().setProperty("/sector", oSelectedItem.getTitle());
				this.oModel.getModel().setProperty("/valueState/sector", "None");
				this.oModel.getModel().setProperty("/valueStateText/sector", "");
			} else if (sId.includes("vendor")) {
				this.oModel.getModel().setProperty("/vendor", oSelectedItem.getTitle());
				this.oModel.getModel().setProperty("/valueState/vendor", "None");
				this.oModel.getModel().setProperty("/valueStateText/vendor", "");
			}
		}

		// _configValueHelpDialog: function () {
		// 	var sInputValue = this.byId("productInput").getValue(),
		// 		oModel = this.getView().getModel(),
		// 		aProducts = oModel.getProperty("/ProductCollection");

		// 	aProducts.forEach(function (oProduct) {
		// 		oProduct.selected = (oProduct.Name === sInputValue);
		// 	});
		// 	oModel.setProperty("/ProductCollection", aProducts);
		// },

		// checkRequired: function (oElement) {
		// 	return oElement.getParent().getAggregation("label").getProperty("required");
		// }

		// hasProperty: function (oData, sPattern) {
		// 	return !Object.keys(oData).every((key) => !key.includes(sPattern));
		// },

		/**
		 * Similar to onAfterRendering, but this hook is invoked before the controller's View is re-rendered
		 * (NOT before the first rendering! onInit() is used for that one!).
		 * @memberOf com.neom.payroll.Payroll_App.view.View2
		 */
		//	onBeforeRendering: function() {
		//
		//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.neom.payroll.Payroll_App.view.View2
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.neom.payroll.Payroll_App.view.View2
		 */
		// onExit: function () {
		// 	this.getOwnerComponent().getModel("appModel").detachBatchRequestCompleted();
		// }

	});

});
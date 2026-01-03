sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/Label",
    "sap/ui/core/format/DateFormat",
    "sap/ui/model/json/JSONModel",
    "sap/m/Token",
    'sap/m/MessageToast'
],
    /**
     * @param {typeof sap.ui.core.mvc.Controller} Controller
     */
    function (Controller, Label, DateFormat, JSONModel, Token, MessageToast) {
        "use strict";

        return Controller.extend("zcantu.zcastkpstockphysical.controller.View1", {

            onInit: function () {
                this._aReceivedData = []
                let oViewModel = new JSONModel({
                    autoRefresh: false,
                    lastSearchDate: "",
                    intervalStarted: false,
                    lastSearchDateVisible: false

                });
                this._setModel(oViewModel, "backlogViewModel");
                this._oCustomMultiComboBox = this.byId("multiComboBox");

            },

            onDataReceived: function (oEvent) {
                let rows = oEvent.getSource().getTable().getRows()
                rows.forEach(row => {
                    let cells = row.getCells()
                    cells.forEach(cell => {
                        cell.setVisible(false)
                    });
                });
            },

            onAfterRendering: function (event) {
                this.getView().byId("WarehouseNumberFilter").addDefaultFilterValue(new sap.ui.comp.smartfilterbar.SelectOption().setLow("D001"));
                this.getView().byId("WarehouseNumberFilter").addDefaultFilterValue(new sap.ui.comp.smartfilterbar.SelectOption().setLow("D002"));
                this.getView().byId("WarehouseNumberFilter").addDefaultFilterValue(new sap.ui.comp.smartfilterbar.SelectOption().setLow("D003"));
                this.getView().byId("WarehouseNumberFilter").addDefaultFilterValue(new sap.ui.comp.smartfilterbar.SelectOption().setLow("D004"));
                this.getView().byId("WarehouseNumberFilter").addDefaultFilterValue(new sap.ui.comp.smartfilterbar.SelectOption().setLow("D005"));
            },

            onBeforeRebindTable: function (oControlEvent) {

                this._setDefaultExpandedLevel(oControlEvent.getSource().getTable())
                this._createTableMultilabelHeader(oControlEvent.getSource().getTable())
                this._changeUILayoutForBacklogTab()
                this._changeColumnsVisibilityByWarehouseFilter()
                const that = this;
                const mBindingParams = oControlEvent.getParameter("bindingParams");
                mBindingParams.events = {
                    "dataReceived": function (oEvent) {
                        const aReceivedData = oEvent.getParameter('data');
                        that._calcPercentage(aReceivedData);

                    }
                }
            },

            onBacklogTabSelect: function (oEvent) {
                this._changeUILayoutForBacklogTab()
                this.getView().byId("backlogFilter").fireSearch()
            },

            onBacklogFilterSearch: function (oEvent) {
                this.getView().getModel("backlogViewModel").setProperty("/lastSearchDate", new Date())
                this.getView().getModel("backlogViewModel").setProperty("/lastSearchDateVisible", true)
                
                let bState = this.getView().byId("autoRefreshSwitch").getState();
                if (bState) {
                let bStategroupBranches = this.getView().byId("groupBranchesSwitch").getState();
                let bgroupByRegions = this.getView().byId("groupByRegionsSwitch").getState();
                if(bStategroupBranches || bgroupByRegions){
                    const filterItems = this.getView().byId("backlogFilter").getAllFilterItems()
                    const WarehouseNumberFilter = filterItems.filter(function (filterItem) {
                        return filterItem.getName() == "WarehouseNumber";
                      })[0];

                      WarehouseNumberFilter.getControl().destroyTokens()

                      WarehouseNumberFilter.getControl().fireTokenUpdate()

                }
                    this._startAutomaticInterval();
                } else {
                    this.getView().byId("WarehouseNumberFilter").addDefaultFilterValue(new sap.ui.comp.smartfilterbar.SelectOption().setLow("D001"));
                    this.getView().byId("WarehouseNumberFilter").addDefaultFilterValue(new sap.ui.comp.smartfilterbar.SelectOption().setLow("D002"));
                    this.getView().byId("WarehouseNumberFilter").addDefaultFilterValue(new sap.ui.comp.smartfilterbar.SelectOption().setLow("D003"));
                    this.getView().byId("WarehouseNumberFilter").addDefaultFilterValue(new sap.ui.comp.smartfilterbar.SelectOption().setLow("D004"));
                    this.getView().byId("WarehouseNumberFilter").addDefaultFilterValue(new sap.ui.comp.smartfilterbar.SelectOption().setLow("D005"));
                    this._clearInterval();
                }
            },

            onUpdateFilterForAutoRefresh: function (oEvent) {

                var bState = this.getView().byId("autoRefreshSwitch").getState();

                const oFormatDate = DateFormat.getDateTimeInstance({
                    pattern: "yyyy-MM-dd",
                });

                let oDateTo = new Date();
                let oDateFrom = new Date(new Date().setDate(oDateTo.getDate() - 15));

                let aFilterItems = this.getView().byId("backlogFilter").getFilterGroupItems()
                aFilterItems.forEach(oFilterItems => {

                    const sPropertyName = oFilterItems.getControl().getId().split('-').slice(-1)[0]

                    switch (sPropertyName) {
                        case "StockType":
                            if (bState) {
                                let aInitialWarehouses = ["F1", "F2", "S6", "B5"]
                                for (let index = 0; index < aInitialWarehouses.length; index++) {
                                    const sWarehouse = aInitialWarehouses[index];

                                    const oToken = new Token({
                                        key: sWarehouse,
                                        text: this._getModelText(sWarehouse) + " (" + sWarehouse + ")"
                                    })

                                    oFilterItems.getControl().addToken(oToken)
                                }

                            } else {
                                oFilterItems.getControl().destroyTokens()
                            }

                            oFilterItems.getControl().fireTokenUpdate() //Only  adding the token was not refreshing the smartFilter Filter items

                            break

                        case "DeliveryCreatedOn":
                        case "SalesOrderCreatedOn":
                            if (oFilterItems.getControl().getVisible() && bState) {
                                oFilterItems.getControl().setValue(oFormatDate.format(oDateFrom))
                                oFilterItems.getControl().setSecondDateValue(oDateTo)
                            } else {
                                oFilterItems.getControl().setDateValue(null)
                                oFilterItems.getControl().setSecondDateValue(null)
                            }
                            break
                    }
                })

            },

            onGroupBranches: function (oEvent) {
            },
            onGroupByRegions: function (oEvent) {
            },

            _startAutomaticInterval: function () {
                var self = this;
                var bIntervalStarted = self.getView().getModel("backlogViewModel").getProperty("/intervalStarted")

                if (!bIntervalStarted) {
                    var bIntervalStarted = self.getView().getModel("backlogViewModel").setProperty("/intervalStarted", true)
                    this.intervalHandle = setInterval(function () {
                        self.onBacklogTabSelect()
                    }, 300000);
                }
            },

            _setNextTabFilter: function () {

                var sCurrentKey = this.getView().byId("backlogTab").getSelectedKey();

                switch (sCurrentKey) {
                    case "deliveries":
                        this.getView().byId("backlogTab").setSelectedKey("salesOrders");
                        break;
                    case "salesOrders":
                        this.getView().byId("backlogTab").setSelectedKey("deliveries");
                        break;
                }
            },

            _clearInterval: function () {
                var self = this;
                if (this.intervalHandle) {
                    self.getView().getModel("backlogViewModel").setProperty("/intervalStarted", false)
                    clearInterval(this.intervalHandle);
                }
            },

            _getColumnPrefix: function (oColumn) {
                return oColumn.getId().split('-').slice(-1)[0].substring(0, 2).toUpperCase()
            },

            _getColumnPrefixCalc: function (oColumnName) {
                return oColumnName.split('-').slice(-1)[0].substring(7, 12).toUpperCase()
            },

            _createTableMultilabelHeader: function (oTable) {
                let aColumns = oTable.getColumns()
                let sLastTotalColumnPrefix = ""
                aColumns.forEach(oColumn => {

                    if (oColumn.getMultiLabels().length > 0) {
                        return
                    }

                    const sStoragePrefix = this._getColumnPrefix(oColumn)

                    let sStorageName = this._getModelText(sStoragePrefix, [], true)
                    if (!sStorageName) {
                        return
                    }

                    let label = new Label({
                        text: this._getModelText(sStoragePrefix),
                        textAlign: "Center",
                        width: "100%"
                    })

                    //Set the Span to merge the totals of the same warehouse
                    if (sLastTotalColumnPrefix != sStoragePrefix) {
                        sLastTotalColumnPrefix = sStoragePrefix
                        oColumn.setHeaderSpan(2)
                    }

                    oColumn.addMultiLabel(label)
                    oColumn.getLabel().setTextAlign("Center")
                    oColumn.addMultiLabel(oColumn.getLabel())
                });

            },

            _changeColumnsVisibilityByWarehouseFilter: function (oEvent) {

            },

            _changeUILayoutForBacklogTab: function () {

                let bSalesOrder = false
                let bDeliveries = false

                const sSelectedKey = this.getView().byId("backlogTab").getSelectedKey()
                if (sSelectedKey == "salesOrders") {
                    bSalesOrder = true
                    bDeliveries = false
                    this.getView().byId("backlogTable").setHeader(this._getModelText("salesOrder"))
                } else {
                    bSalesOrder = false
                    bDeliveries = true
                    this.getView().byId("backlogTable").setHeader(this._getModelText("deliveries"))
                }

                let aColumns = this.getView().byId("backlogTable").getTable().getColumns()
                var bStategroupByRegions = this.getView().byId("groupByRegionsSwitch").getState();
                var bStategroupByBranches = this.getView().byId("groupBranchesSwitch").getState();

                let aStockType = this.getView().byId("multiComboBox").getSelectedKeys();

                aColumns.forEach(oColumn => {
                    const sStoragePrefix = this._getColumnPrefix(oColumn)
                    if (sStoragePrefix == "F1" || sStoragePrefix == "F2" || sStoragePrefix == "S6" || sStoragePrefix == "B5") {
                        if (aStockType.length > 0) {
                            const exist = aStockType.find(value => value === sStoragePrefix)

                            if (exist !== undefined) {
                                oColumn.setVisible(true)
                            } else {
                                oColumn.setVisible(false)
                            }
                        } else {
                            oColumn.setVisible(true)
                        }

                    }
                })


                if (bStategroupByRegions && bStategroupByBranches) {
                    MessageToast.show(this._getModelText("groupingError"));
                } else {
                    aColumns.forEach(oColumn => {
                        const sPropertyName = oColumn.getId().split('-').slice(-1)[0]
                        switch (sPropertyName) {
                            case "BrazilRegion":
                                oColumn.setGrouped(false)
                                break
                            case "WarehouseNameSort":
                                oColumn.setGrouped(false)
                                break
                            case "NodeDescription":
                                oColumn.setGrouped(false)
                                break
                            case "BranchGrouping":
                                oColumn.setGrouped(false)
                                break
                        }
                    })
                    aColumns.forEach(oColumn => {
                        const sPropertyName = oColumn.getId().split('-').slice(-1)[0]
                        if (bStategroupByRegions) {
                            switch (sPropertyName) {
                                case "BrazilRegion":
                                    oColumn.setGrouped(true)
                                    break
                            }
                        } else if (bStategroupByBranches) {
                            switch (sPropertyName) {
                                case "BranchGrouping":
                                    oColumn.setGrouped(true)
                                    break
                            }
                        }
                        else {
                            switch (sPropertyName) {
                                case "WarehouseNameSort":
                                    oColumn.setGrouped(true)
                                    break
                            }
                        }

                    })
                    aColumns.forEach(oColumn => {
                        const sPropertyName = oColumn.getId().split('-').slice(-1)[0]
                        switch (sPropertyName) {
                            case "NodeDescription":
                                oColumn.setGrouped(true)
                                break
                        }
                    });

                };


            },

            _setDefaultExpandedLevel: function (oTable) {
                oTable.setNumberOfExpandedLevels(0)
            },

            _calcPercentage: function (aReceivedData) {
                const that = this;
                if (aReceivedData.__batchResponses !== undefined) {

                    var aColumns = that.getView().byId("backlogTable").getTable().getColumns();

                    let oResultTotal = aReceivedData.__batchResponses[0].data.results[0];

                    that._aReceivedData.push(oResultTotal);

                    aColumns.forEach(oColumn => {
                        switch (oColumn.getProperty("sortProperty")) {
                            case "F2Percentage":
                                let F2Percentage = (oResultTotal.F2StockQuantity / oResultTotal.ttlStockQuantityTotal) * 100;
                                if (isNaN(F2Percentage)) {
                                } else {
                                    F2Percentage = parseFloat(F2Percentage.toFixed(2))
                                }
                                that.getView().getModel().setProperty(oResultTotal.__metadata.id.split("ZGWCA_STKP_STOCKPHYSICALAPP_SRV")[1] + "/" + oColumn.getProperty("sortProperty"), F2Percentage)
                                break;
                            case "F1Percentage":
                                let F1Percentage = (oResultTotal.F1StockQuantity / oResultTotal.ttlStockQuantityTotal) * 100;
                                if (isNaN(F1Percentage)) {
                                } else {
                                    F1Percentage = parseFloat(F1Percentage.toFixed(2))
                                }
                                that.getView().getModel().setProperty(oResultTotal.__metadata.id.split("ZGWCA_STKP_STOCKPHYSICALAPP_SRV")[1] + "/" + oColumn.getProperty("sortProperty"), F1Percentage)
                                break;
                            case "S6Percentage":
                                let S6Percentage = (oResultTotal.S6StockQuantity / oResultTotal.ttlStockQuantityTotal) * 100;
                                if (isNaN(S6Percentage)) {
                                } else {
                                    S6Percentage = parseFloat(S6Percentage.toFixed(2))
                                }
                                that.getView().getModel().setProperty(oResultTotal.__metadata.id.split("ZGWCA_STKP_STOCKPHYSICALAPP_SRV")[1] + "/" + oColumn.getProperty("sortProperty"), S6Percentage)
                                break;
                            case "B5Percentage":
                                let B5Percentage = (oResultTotal.B5StockQuantity / oResultTotal.ttlStockQuantityTotal) * 100;
                                if (isNaN(B5Percentage)) {
                                } else {
                                    B5Percentage = parseFloat(B5Percentage.toFixed(2))
                                }
                                that.getView().getModel().setProperty(oResultTotal.__metadata.id.split("ZGWCA_STKP_STOCKPHYSICALAPP_SRV")[1] + "/" + oColumn.getProperty("sortProperty"), B5Percentage)
                                break;
                            case "TotalPercentage":
                                let oResultTotalPerc = aReceivedData.__batchResponses[0].data.results[0].ttlStockQuantityTotal;
                                let TotalPercentage = (oResultTotal.ttlStockQuantityTotal / oResultTotalPerc) * 100;
                                if (isNaN(TotalPercentage)) {
                                } else {
                                    TotalPercentage = parseFloat(TotalPercentage.toFixed(2))
                                }
                                that.getView().getModel().setProperty(oResultTotal.__metadata.id.split("ZGWCA_STKP_STOCKPHYSICALAPP_SRV")[1] + "/" + oColumn.getProperty("sortProperty"), TotalPercentage)
                                break;
                        }
                    });

                    let aRowsbatchResponses = aReceivedData.__batchResponses[1].data.results.length;
                    for (let i = 0; i < aRowsbatchResponses; i++) {
                        var aColumns = that.getView().byId("backlogTable").getTable().getColumns();

                        that._aReceivedData.push(oResultTotal);
                        
                        let oResult = aReceivedData.__batchResponses[1].data.results[i];
                        that._aReceivedData.push(oResult);
                        aColumns.forEach(oColumn => {
                            switch (oColumn.getProperty("sortProperty")) {
                                case "F2Percentage":
                                    let F2Percentage = (oResult.F2StockQuantity / oResult.ttlStockQuantityTotal) * 100;
                                    if (isNaN(F2Percentage)) {
                                    } else {
                                        F2Percentage = parseFloat(F2Percentage.toFixed(2))
                                    }
                                    that.getView().getModel().setProperty(oResult.__metadata.id.split("ZGWCA_STKP_STOCKPHYSICALAPP_SRV")[1] + "/" + oColumn.getProperty("sortProperty"), F2Percentage)
                                    break;
                                case "F1Percentage":
                                    let F1Percentage = (oResult.F1StockQuantity / oResult.ttlStockQuantityTotal) * 100;
                                    if (isNaN(F1Percentage)) {
                                    } else {
                                        F1Percentage = parseFloat(F1Percentage.toFixed(2))
                                    }
                                    that.getView().getModel().setProperty(oResult.__metadata.id.split("ZGWCA_STKP_STOCKPHYSICALAPP_SRV")[1] + "/" + oColumn.getProperty("sortProperty"), F1Percentage)
                                    break;
                                case "S6Percentage":
                                    let S6Percentage = (oResult.S6StockQuantity / oResult.ttlStockQuantityTotal) * 100;
                                    if (isNaN(S6Percentage)) {
                                    } else {
                                        S6Percentage = parseFloat(S6Percentage.toFixed(2))
                                    }
                                    that.getView().getModel().setProperty(oResult.__metadata.id.split("ZGWCA_STKP_STOCKPHYSICALAPP_SRV")[1] + "/" + oColumn.getProperty("sortProperty"), S6Percentage)
                                    break;
                                case "B5Percentage":
                                    let B5Percentage = (oResult.B5StockQuantity / oResult.ttlStockQuantityTotal) * 100;
                                    if (isNaN(B5Percentage)) {
                                    } else {
                                        B5Percentage = parseFloat(B5Percentage.toFixed(2))
                                    }
                                    that.getView().getModel().setProperty(oResult.__metadata.id.split("ZGWCA_STKP_STOCKPHYSICALAPP_SRV")[1] + "/" + oColumn.getProperty("sortProperty"), B5Percentage)
                                    break;
                                case "TotalPercentage":
                                    let oResultTotal = aReceivedData.__batchResponses[0].data.results[0].ttlStockQuantityTotal;
                                    let TotalPercentage = (oResult.ttlStockQuantityTotal / oResultTotal) * 100;
                                    if (isNaN(TotalPercentage)) {
                                    } else {
                                        TotalPercentage = parseFloat(TotalPercentage.toFixed(2))
                                    }
                                    that.getView().getModel().setProperty(oResult.__metadata.id.split("ZGWCA_STKP_STOCKPHYSICALAPP_SRV")[1] + "/" + oColumn.getProperty("sortProperty"), TotalPercentage)
                                    break;
                            }
                        });
                    }
                }

                if (aReceivedData.__batchResponses === undefined) {

                    let aRowsReceivedData = aReceivedData.results.length;

                    for (var i = 0; i < aRowsReceivedData; i++) {
                        let oResult = aReceivedData.results[i];
                        let WarehouseNameSort = aReceivedData.results[i].WarehouseNameSort;
                        var aColumns = that.getView().byId("backlogTable").getTable().getColumns();

                        let oRowsaReceivedData = that._aReceivedData.length;

                        for (var j = 0; j < oRowsaReceivedData; j++) {

                            aColumns.forEach(oColumn => {
                                switch (oColumn.getProperty("sortProperty")) {
                                    case "F2Percentage":
                                        let F2Percentage = (oResult.F2StockQuantity / oResult.ttlStockQuantityTotal) * 100;
                                        if (isNaN(F2Percentage)) {
                                        } else {
                                            F2Percentage = parseFloat(F2Percentage.toFixed(2))
                                        }
                                        that.getView().getModel().setProperty(oResult.__metadata.id.split("ZGWCA_STKP_STOCKPHYSICALAPP_SRV")[1] + "/" + oColumn.getProperty("sortProperty"), F2Percentage)
                                        break;
                                    case "F1Percentage":
                                        let F1Percentage = (oResult.F1StockQuantity / oResult.ttlStockQuantityTotal) * 100;
                                        if (isNaN(F1Percentage)) {
                                        } else {
                                            F1Percentage = parseFloat(F1Percentage.toFixed(2))
                                        }
                                        that.getView().getModel().setProperty(oResult.__metadata.id.split("ZGWCA_STKP_STOCKPHYSICALAPP_SRV")[1] + "/" + oColumn.getProperty("sortProperty"), F1Percentage)
                                        break;
                                    case "S6Percentage":
                                        let S6Percentage = (oResult.S6StockQuantity / oResult.ttlStockQuantityTotal) * 100;
                                        if (isNaN(S6Percentage)) {
                                        } else {
                                            S6Percentage = parseFloat(S6Percentage.toFixed(2))
                                        }
                                        that.getView().getModel().setProperty(oResult.__metadata.id.split("ZGWCA_STKP_STOCKPHYSICALAPP_SRV")[1] + "/" + oColumn.getProperty("sortProperty"), S6Percentage)
                                        break;
                                    case "B5Percentage":
                                        let B5Percentage = (oResult.B5StockQuantity / oResult.ttlStockQuantityTotal) * 100;
                                        if (isNaN(B5Percentage)) {
                                        } else {
                                            B5Percentage = parseFloat(B5Percentage.toFixed(2))
                                        }
                                        that.getView().getModel().setProperty(oResult.__metadata.id.split("ZGWCA_STKP_STOCKPHYSICALAPP_SRV")[1] + "/" + oColumn.getProperty("sortProperty"), B5Percentage)
                                        break;
                                    case "TotalPercentage":
                                        let oQuantityTotal = that._aReceivedData.find(aReceivedData => aReceivedData.WarehouseNameSort == WarehouseNameSort).ttlStockQuantityTotal;
                                        let TotalPercentage = (oResult.ttlStockQuantityTotal / oQuantityTotal) * 100;
                                        if (isNaN(TotalPercentage)) {
                                        } else {
                                            TotalPercentage = parseFloat(TotalPercentage.toFixed(2))
                                        }
                                        that.getView().getModel().setProperty(oResult.__metadata.id.split("ZGWCA_STKP_STOCKPHYSICALAPP_SRV")[1] + "/" + oColumn.getProperty("sortProperty"), TotalPercentage)
                                        break;
                                }
                            })
                        }
                    }
                }
            },

            _formatDateAsGroupHeader: function (oDate) {
                return DateFormat.getDateInstance({ style: "short", UTC: true }).format(oDate);
            },

            _getModelText: function (sText, aPlaceholder, bIgnoreFails) {
                return this.getOwnerComponent().getModel("i18n").getResourceBundle().getText(sText, aPlaceholder, bIgnoreFails);
            },

            _setModel: function (oModel, sName) {
                return this.getView().setModel(oModel, sName);
            },

            _getModel: function (sName) {
                return this.getView().getModel(sName);
            },
            customFieldChange: function (oControlEvent) {
                var oControl = oControlEvent.getSource(),
                    bHasValue = false;

                if (oControl.getSelectedKeys().length > 0) {
                    bHasValue = false;
                }
                oControl.data("hasValue", bHasValue);
            },
            onAfterVariantLoad: function () {
                var oData, oCustomFieldData;
                if (this._oSmartFilterBar) {
                    oData = this._oSmartFilterBar.getFilterData();
                    oCustomFieldData = oData["_CUSTOM"];
                    if (oCustomFieldData) {
                        this._oCustomMultiComboBox.setSelectedKeys(oCustomFieldData.MyOwnFilterField);
                        this._oCustomSelect.setSelectedKey(oCustomFieldData.MyOwnRatingIndicator);
                        this._oCustomSwitch.setState(oCustomFieldData.MyOwnSwitch);
                    }
                }
            },
            _updateCustomFilter: function () {
                if (this._oSmartFilterBar) {
                    var oData = this._oSmartFilterBar.getFilterData();
                    oData._CUSTOM = {
                        MyOwnFilterField: this._oCustomMultiComboBox.getSelectedKeys(),
                        MyOwnRatingIndicator: this._oCustomSelect.getSelectedKey(),
                        MyOwnSwitch: this._oCustomSwitch.getState()
                    };
                    this._oSmartFilterBar.setFilterData(oData, true);
                }
            },

        });
    });
import openpyxl
import json
import os
import re

PT_TRANSLATIONS = {
    # Categories
    "Build": "Construção",
    "Hardware": "Ferragens",
    "Lighting": "Iluminação",
    "Bathroom FF&E": "Banheiro FF&E",
    "Bathroom Finishes": "Acabamentos Banheiro",
    "Kitchen FF&E": "Cozinha FF&E",
    "Kitchen Finishes": "Acabamentos Cozinha",
    "Living Furniture": "Mobiliário Estar",
    "Living Finishes": "Acabamentos Estar",
    "Bedroom Furniture": "Mobiliário Quartos",
    "Bedroom Finishes": "Acabamentos Quartos",
    
    # Build Sections
    "Preliminaries & Site Setup": "Instalações Iniciais e Canteiro",
    "Demolition & Enabling Works": "Demolição e Trabalhos Preparatórios",
    "Groundworks & Drainage": "Fundações e Drenagem",
    "Roof & External Envelope": "Cobertura e Envoltória Externa",
    "Windows & External Doors": "Janelas e Portas Externas",
    "Internal Construction & Finishes": "Construção Interna e Acabamentos",
    "Plumbing & Heating": "Canalização e Aquecimento",
    "Electrical & Lighting": "Elétrica e Iluminação",
    "Ventilation & Mechanical Systems": "Ventilação e Sistemas Mecânicos",
    "External Works & Landscaping": "Obras Externas e Paisagismo",
    "Testing, Handover & Completion": "Testes, Entrega e Conclusão",
    
    # Rooms & Zones
    "Powder Room": "Lavabo",
    "Master En-Suite": "Suíte Principal",
    "Bathroom 1": "Banheiro 1",
    "Bathroom 2": "Banheiro 2",
    "Bathroom 3": "Banheiro 3",
    "Kitchen": "Cozinha",
    "Pantry": "Despensa",
    "Utility": "Lavandaria / Área de Serviço",
    "Mud Room": "Vestíbulo / Mudroom",
    "Dining Room": "Sala de Jantar",
    "Living Room": "Sala de Estar",
    "Home Office": "Escritório em Casa",
    "Office": "Escritório",
    "Entry Way": "Entrada / Hall",
    "Master Bedroom": "Quarto Principal",
    "Bedroom 2": "Quarto 2",
    "Bedroom 3": "Quarto 3",
    "Bedroom 4": "Quarto 4",
    "Bedroom 5": "Quarto 5",
    "Door Hardware": "Ferragens de Portas",
    "Cabinetry Hardware": "Ferragens de Armários",
    "Electrical Hardware": "Acessórios Elétricos",
    "Miscellaneous Hardware": "Ferragens Diversas",
    "Pendant Lights": "Lustres Pendentes",
    "Wall Sconces": "Arandelas de Parede",
    "Chandeliers": "Candelabros",
    "General Ceiling Lights": "Plafoniers e Iluminação Geral",
    "Miscellaneous Fixtures": "Acessórios de Iluminação Diversos",

    # Items / Tasks
    "Site setup": "Instalação do canteiro",
    "Project management": "Gestão de projeto",
    "Access & protection": "Acessos e proteções provisórias",
    "Waste management": "Gestão de resíduos e entulho",
    "Deliveries & storage": "Recebimento e armazenamento",
    "Internal strip-out": "Remoção e desmontagem interna",
    "Kitchen & bathroom strip-out": "Remoção de cozinha e banheiros",
    "Structural openings": "Aberturas estruturais",
    "Service isolation": "Isolamento de instalações técnicas",
    "Temporary works": "Obras e escoramentos temporários",
    "Setting out": "Marcação e piquetagem de obra",
    "Foundations": "Fundações e sapatas",
    "Ground floor build-up": "Camada e contrapiso térreo",
    "Drainage": "Drenagem e esgoto",
    "Roof structure": "Estrutura do telhado",
    "Roof covering": "Cobertura e impermeabilização do telhado",
    "External walls": "Paredes externas e isolamento",
    "Weathering": "Rufos, calhas e vedação climática",
    "Roof drainage": "Descidas de águas pluviais",
    "Windows": "Janelas",
    "External doors & glazing": "Portas externas e caixilharia de vidro",
    "Making good": "Remates e reparações",
    "Partitions & plastering": "Divisórias em pladur e estuque",
    "Doors & trims": "Portas internas e rodapés/guarnições",
    "Floors & tiling": "Preparação e assentamento de pisos e azulejos",
    "Kitchen & bathroom install": "Instalação de marcenaria de cozinha e banheiros",
    "Decoration": "Pintura e decoração",
    "Water & waste": "Rede de água fria/quente e esgotos",
    "Sanitary connections": "Ligações finais de louças e metais",
    "Hot water": "Caldeira / acumulador de água quente",
    "Heating": "Piso radiante e radiadores",
    "Commissioning": "Ensaios e comissionamento de canalização",
    "Electrical installation": "Quadro elétrico, fiação e tomadas",
    "Lighting & controls": "Comandos de iluminação e dimmers",
    "Life safety": "Deteção de fumos e monóxido de carbono",
    "Data & security": "Rede estruturada Wi-Fi e videoporteiro",
    "Testing": "Testes de conformidade elétrica",
    "Bathroom extract": "Extração mecânica de ar em banheiros",
    "Kitchen extract": "Exaustor de cozinha com conduta externa",
    "Air conditioning": "Ar condicionado e climatização",
    "Controls": "Termostatos e controladores de climatização",
    "Builders work": "Roços, caixas e passagens para tubagens",
    "Paving & steps": "Pavimentos externos e degraus",
    "Boundaries": "Muros de vedação, cercas e portões",
    "External drainage": "Valetas e drenagem superficial externa",
    "Garden reinstatement": "Terraplanagem e reposição de relva/jardim",
    "External services": "Pontos elétricos e iluminação de jardim",
    "Building Control": "Vistorias regulamentares e licenças de habitabilidade",
    "Certificates & warranties": "Emissão de certificados, garantias e manuais",
    "Final clean": "Limpeza final de fim de obra",
    "Snagging": "Levantamento de defeitos e retoques finais",

    # Fixtures & Items
    "Door Handle": "Puxador de Porta",
    "Privacy Set": "Fechadura com Tranca de Privacidade",
    "Door Hinges": "Dobradiças de Porta",
    "Slide Hardware": "Ferragens para Porta de Correr",
    "Kitchen Handle": "Puxador de Cozinha",
    "2 Gang Light Switch": "Interruptor Duplo",
    "3 Gang Light Switch": "Interruptor Triplo",
    "Standard Socket": "Tomada Padrão",
    "2 Gang Dimmer": "Dimmer Duplo",
    "Venetian Blind": "Persiana Veneziana",
    "Pendant Light": "Luminária Pendente",
    "Wall Light": "Arandela de Parede",
    "Plaster Wall Light": "Arandela de Gesso Embutida",
    "Chandelier": "Lustre / Candelabro",
    "Downlight": "Foco Embutido (Spot / Downlight)",
    "Flush Mount": "Plafonier de Teto",
    "Vanity": "Bancada com Gabinete",
    "Vanity ": "Bancada com Gabinete",
    "Sink": "Lavatório / Cuba",
    "Sink Faucet": "Torneira de Lavatório",
    "Toilet": "Bacia Sanitária / Vaso",
    "Hand Towel Holder": "Porta-Toalha de Rosto",
    "Medicine Cabinet": "Armário com Espelho",
    "Toilet Roll Holder": "Porta-Papel Higiênico",
    "Hooks": "Ganchos de Parede",
    "Bath": "Banheira",
    "Bath Faucet": "Misturador de Banheira",
    "Bath Screen": "Resguardo / Vidro de Banheira",
    "Shower Mixer": "Misturador de Duche",
    "Shower Head": "Chuveiro de Teto / Ducha",
    "Shower Screen": "Box de Banheiro / Resguardo de Vidro",
    "Shower Shelf": "Prateleira de Box",
    "Heated Towel Rail": "Toalheiro Aquecido",
    "Towel Rail": "Toalheiro de Banho",
    "Mirror": "Espelho",
    "Fridge Freezer": "Geladeira / Frigorífico Combinado",
    "Oven": "Forno Embutido",
    "Hob": "Placa de Indução / Fogão",
    "Cooktop": "Fogão Cooktop",
    "Rangehood": "Exaustor / Coifa",
    "Dishwasher": "Máquina de Lavar Louça",
    "Wine Fridge": "Adega Climatizada",
    "Coffee Machine": "Máquina de Café Embutida",
    "Microwave": "Micro-ondas",
    "Mircowave": "Micro-ondas",
    "Hot/Filter Water Tap": "Torneira com Filtro / Água Quente",
    "Insinkerator": "Triturador de Lixo de Pia",
    "Waste Sorting Bin": "Lixeira Seletiva Integrada",
    "Washing Machine": "Máquina de Lavar Roupa",
    "Clothes Dryer": "Secadora de Roupa",
    "Sink / Tub": "Tanque / Lava-Roupa",
    "Laundry Sorting Bin": "Cesto de Roupa Suja Integrado",
    "Built In Ironing Board": "Tábua de Passar Embutida",
    "Hanging Rail": "Varão para Pendurar Roupas",
    "Floor Finish": "Revestimento de Piso",
    "Wall Paint": "Tinta de Parede",
    "Ceiling Paint": "Tinta de Teto",
    "Wall Finish": "Revestimento de Parede",
    "Kickboard": "Rodapé de Móvel / Rodapé",
    "Cornice": "Sanca de Teto / Moldura",
    "Misc. Finish": "Acabamento Diversos",
    "Backsplash": "Revestimento Frontal (Backsplash)",
    "Wall Cladding": "Revestimento de Parede Decorativo",
    "Table": "Mesa de Jantar",
    "Chairs / Bench": "Cadeiras / Banco de Jantar",
    "Bar Cabinet": "Móvel Bar",
    "Bar Stools": "Banquetas de Bar",
    "Dining Server": "Aparador de Jantar",
    "Couch": "Sofá",
    "Accent Chair": "Poltrona Decorativa",
    "Ottoman": "Puff / Banqueta Otomana",
    "Coffee Table": "Mesa de Centro",
    "End/Side Table": "Mesa Lateral / Apoio",
    "TV Unit": "Móvel de TV / Rack",
    "Table Lamp": "Abajur de Mesa",
    "Floor Lamp": "Luminária de Chão",
    "Desk": "Secretária / Mesa de Trabalho",
    "Desk Storage": "Gaveteiro de Escritório",
    "Chair": "Cadeira Ergonômica",
    "Storage Unit": "Estante / Módulo de Armazenamento",
    "Bookcase": "Estante de Livros",
    "Desk Lamp": "Luminária de Secretária",
    "Bed Frame": "Estrutura de Cama",
    "Mattress": "Colchão",
    "Nightstand": "Mesa de Cabeceira",
    "Dresser": "Cômoda com Espelho",
    "Chest of Drawers": "Gaveteiro Alto",
    "Storage Bench": "Banco Baú de Quarto",
    "Porcelain Tile": "Porcelanato",
    "Paint": "Pintura Acrílica",
    "Ceramic Tile": "Azulejo Cerâmico",
    "Porecelain": "Porcelanato Retificado",
    "Floor Tile": "Piso Cerâmico / Porcelanato",
    "Product Type": "Item Personalizado"
}

def translate(text):
    if not text:
        return ""
    text_clean = str(text).strip()
    if text_clean in PT_TRANSLATIONS:
        return PT_TRANSLATIONS[text_clean]
    # Check partial
    for k, v in PT_TRANSLATIONS.items():
        if k.lower() == text_clean.lower():
            return v
    # Common words substitution for scopes
    scope_pt = text_clean
    replacements = [
        ("Supply and install", "Fornecimento e instalação de"),
        ("New or altered", "Nova ou adaptada"),
        ("Provide certificates", "Emissão de certificados"),
        ("Scaffolding / access", "Andaimes, acessos"),
        ("Floor preparation", "Preparação do contrapiso"),
        ("Painting and decorating", "Pintura e decoração"),
        ("Internal strip-out", "Demolição e desmonte interno"),
        ("Remove existing", "Remoção de existente"),
        ("Hot and cold water", "Água quente e fria"),
        ("Testing / balancing", "Testes e balanceamento"),
        ("Openings / boxing", "Aberturas e sancas"),
        ("Electrical testing", "Ensaios e testes elétricos"),
        ("Snagging / defects", "Resolução de não-conformidades e retoques"),
        ("Skips / licensed waste", "Contentores e gestão de resíduos licenciados")
    ]
    for en_sub, pt_sub in replacements:
        scope_pt = scope_pt.replace(en_sub, pt_sub)
    return scope_pt

def run():
    xlsx_path = r'seed-data\Copy of The Renovation Hub.xlsx'
    wb = openpyxl.load_workbook(xlsx_path, data_only=True)
    
    categories = [
        {"id": "build", "name": "Build", "namePt": "Construção", "group": "General", "icon": "Hammer", "order": 1, "proposedBudget": 45000, "actualCost": 38250},
        {"id": "hardware", "name": "Hardware", "namePt": "Ferragens", "group": "General", "icon": "Wrench", "order": 2, "proposedBudget": 4200, "actualCost": 3850},
        {"id": "lighting", "name": "Lighting", "namePt": "Iluminação", "group": "General", "icon": "Lightbulb", "order": 3, "proposedBudget": 6500, "actualCost": 6120},
        {"id": "bathroom-ffe", "name": "Bathroom FF&E", "namePt": "Banheiro FF&E", "group": "FF&E and Furniture", "icon": "Bath", "order": 4, "proposedBudget": 18500, "actualCost": 17200},
        {"id": "bathroom-finishes", "name": "Bathroom Finishes", "namePt": "Acabamentos Banheiro", "group": "Finishes", "icon": "Paintbrush", "order": 5, "proposedBudget": 9200, "actualCost": 8840},
        {"id": "kitchen-ffe", "name": "Kitchen FF&E", "namePt": "Cozinha FF&E", "group": "FF&E and Furniture", "icon": "Utensils", "order": 6, "proposedBudget": 22000, "actualCost": 20450},
        {"id": "kitchen-finishes", "name": "Kitchen Finishes", "namePt": "Acabamentos Cozinha", "group": "Finishes", "icon": "Layers", "order": 7, "proposedBudget": 8500, "actualCost": 8100},
        {"id": "living-furniture", "name": "Living Furniture", "namePt": "Mobiliário Estar", "group": "FF&E and Furniture", "icon": "Armchair", "order": 8, "proposedBudget": 14000, "actualCost": 12900},
        {"id": "living-finishes", "name": "Living Finishes", "namePt": "Acabamentos Estar", "group": "Finishes", "icon": "Sparkles", "order": 9, "proposedBudget": 7200, "actualCost": 6800},
        {"id": "bedroom-furniture", "name": "Bedroom Furniture", "namePt": "Mobiliário Quartos", "group": "FF&E and Furniture", "icon": "Bed", "order": 10, "proposedBudget": 16000, "actualCost": 15400},
        {"id": "bedroom-finishes", "name": "Bedroom Finishes", "namePt": "Acabamentos Quartos", "group": "Finishes", "icon": "Grid", "order": 11, "proposedBudget": 6800, "actualCost": 6250}
    ]

    tasks = []
    task_counter = 1

    # 1. Parse Build sheet
    build_sheet = wb['Build']
    current_section = "General"
    current_contractor = "Apex Build Services Ltd"
    for r in range(9, build_sheet.max_row + 1):
        val_b = build_sheet.cell(r, 2).value
        val_d = build_sheet.cell(r, 4).value
        val_e = build_sheet.cell(r, 5).value
        val_g = build_sheet.cell(r, 7).value
        
        if val_b and not val_d and not val_e:
            sec_candidate = str(val_b).strip()
            if "Total" not in sec_candidate and sec_candidate != "Go to Hub":
                current_section = sec_candidate
        elif val_d and val_d != 'Task' and val_d != 'Total Actual':
            task_name_en = str(val_d).strip()
            scope_en = str(val_e).strip() if val_e else ""
            contractor = str(val_b).strip() if val_b and "Insert" not in str(val_b) else current_contractor
            cost = float(val_g) if isinstance(val_g, (int, float)) and val_g > 0 else 750.0
            
            task_obj = {
                "id": f"task-build-{task_counter}",
                "categoryId": "build",
                "section": current_section,
                "sectionPt": translate(current_section),
                "taskName": {
                    "en": task_name_en,
                    "pt": translate(task_name_en)
                },
                "scope": {
                    "en": scope_en,
                    "pt": translate(scope_en)
                },
                "contractorName": contractor,
                "estimatedBudget": round(cost * 1.15, 2),
                "actualCost": round(cost, 2),
                "quantity": 1,
                "unitPrice": round(cost, 2),
                "status": "In Progress" if task_counter % 3 == 0 else ("Completed" if task_counter % 2 == 0 else "Not Started"),
                "externalUrls": [
                    "https://www.building-regs.gov.uk/specs",
                    "https://www.travisperkins.co.uk/materials"
                ] if task_counter % 2 == 0 else ["https://www.specify.design/build-standard"],
                "attachments": [
                    {
                        "id": f"att-{task_counter}-1",
                        "name": f"Scope_Estimate_Quote_{task_name_en.replace(' ', '_')}.pdf",
                        "type": "quote",
                        "url": "https://images.unsplash.com/photo-1541888946425-d0fbb186156f?w=400",
                        "size": "2.4 MB",
                        "uploadedAt": "2026-10-15T14:32:00Z"
                    },
                    {
                        "id": f"att-{task_counter}-2",
                        "name": f"Invoice_Receipt_{task_name_en.replace(' ', '_')}.png",
                        "type": "receipt",
                        "url": "https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=400",
                        "size": "1.1 MB",
                        "uploadedAt": "2026-10-22T09:15:00Z"
                    }
                ] if task_counter % 3 == 0 else [],
                "itemStatus": "Active",
                "leadTime": "2-3 weeks",
                "drawingRef": f"A-10{task_counter % 9 + 1}"
            }
            tasks.append(task_obj)
            task_counter += 1

    # 2. Parse Trade Schedules
    trade_sheets = [
        ("Hardware", "hardware"),
        ("Lighting", "lighting"),
        ("Bathroom FF&E", "bathroom-ffe"),
        ("Bathroom Finishes", "bathroom-finishes"),
        ("Kitchen FF&E", "kitchen-ffe"),
        ("Kitchen Finishes", "kitchen-finishes"),
        ("Living Furniture", "living-furniture"),
        ("Living Finishes", "living-finishes"),
        ("Bedroom Furniture", "bedroom-furniture"),
        ("Bedroom Finishes", "bedroom-finishes")
    ]

    for sheet_name, cat_id in trade_sheets:
        sh = wb[sheet_name]
        is_finishes = "Finishes" in sheet_name
        current_section = "General"
        
        row = 9
        while row <= sh.max_row:
            # Check section header
            val_b = sh.cell(row, 2).value
            if val_b and not is_finishes:
                candidate = str(val_b).strip()
                if "Total" not in candidate and candidate not in ["Insert Image Here", "Product Link", "Go to Hub"]:
                    current_section = candidate
            elif is_finishes and val_b and not sh.cell(row, 5).value:
                candidate = str(val_b).strip()
                if "Total" not in candidate and candidate not in ["Floor Finish", "Wall Paint", "Ceiling Paint", "Wall Finish", "Kickboard", "Cornice", "Misc. Finish", "Backsplash", "Wall Cladding", "Go to Hub"]:
                    current_section = candidate

            # Check item row
            if is_finishes:
                finish_type = sh.cell(row, 2).value
                item_name = sh.cell(row, 5).value
                prod_name = sh.cell(row, 7).value
                qty = sh.cell(row, 11).value
                unit_price = sh.cell(row, 14).value
                actual_cost = sh.cell(row, 16).value
                drawing_ref = sh.cell(row + 1, 5).value
                finish_val = sh.cell(row + 1, 9).value
                prod_code = sh.cell(row + 3, 5).value
                prod_brand = sh.cell(row + 3, 7).value
                features = sh.cell(row + 3, 9).value
                lead_time = sh.cell(row + 3, 16).value
                prod_link = sh.cell(row + 4, 3).value
                
                if finish_type and item_name and str(item_name).strip() not in ["Drawing Ref", "Product Code", "Insert Here"]:
                    item_str = str(item_name).strip()
                    finish_str = str(finish_type).strip()
                    t_name = f"{finish_str}: {item_str}"
                    scope_str = f"Finishing specification for {current_section} ({finish_str} - {item_str})"
                    price = float(unit_price) if isinstance(unit_price, (int, float)) and unit_price > 0 else 85.0
                    cost = float(actual_cost) if isinstance(actual_cost, (int, float)) and actual_cost > 0 else round(price * 12, 2)
                    
                    tasks.append({
                        "id": f"task-{cat_id}-{task_counter}",
                        "categoryId": cat_id,
                        "section": current_section,
                        "sectionPt": translate(current_section),
                        "taskName": {
                            "en": t_name,
                            "pt": f"{translate(finish_str)}: {translate(item_str)}"
                        },
                        "scope": {
                            "en": scope_str,
                            "pt": f"Especificação de acabamentos para {translate(current_section)} ({translate(finish_str)} - {translate(item_str)})"
                        },
                        "contractorName": "Elite Finishes & Decor",
                        "estimatedBudget": round(cost * 1.1, 2),
                        "actualCost": round(cost, 2),
                        "quantity": 12,
                        "unitPrice": round(price, 2),
                        "status": "Ordered" if task_counter % 2 == 0 else "Delivered",
                        "productCode": str(prod_code) if prod_code and "Insert" not in str(prod_code) else f"FIN-{task_counter:04d}",
                        "productBrand": str(prod_brand) if prod_brand and "Insert" not in str(prod_brand) else "Farrow & Ball / Porcelanosa",
                        "finish": str(finish_val) if finish_val and "Insert" not in str(finish_val) else "Matt / Satin",
                        "drawingRef": str(drawing_ref) if drawing_ref and "Insert" not in str(drawing_ref) else f"D-{task_counter:03d}",
                        "leadTime": str(lead_time) if lead_time and "Insert" not in str(lead_time) else "1-2 weeks",
                        "externalUrls": ["https://www.farrow-ball.com", "https://www.porcelanosa.com"],
                        "attachments": [
                            {
                                "id": f"att-{task_counter}-1",
                                "name": f"Spec_Sheet_{item_str.replace(' ', '_')}.pdf",
                                "type": "quote",
                                "url": "https://images.unsplash.com/photo-1507089947368-19c1da9775ae?w=400",
                                "size": "1.8 MB",
                                "uploadedAt": "2026-10-18T11:20:00Z"
                            }
                        ] if task_counter % 2 == 0 else [],
                        "itemStatus": "Specified"
                    })
                    task_counter += 1
                row += 6
            else:
                # Trade item
                item_name = sh.cell(row, 4).value
                prod_name = sh.cell(row, 6).value
                qty = sh.cell(row, 10).value
                unit_price = sh.cell(row, 14 if sheet_name == 'Hardware' else 13).value
                actual_cost = sh.cell(row, 16 if sheet_name == 'Hardware' else 15).value
                drawing_ref = sh.cell(row + 1, 4).value
                finish_val = sh.cell(row + 1, 8).value
                prod_code = sh.cell(row + 3, 4).value
                prod_brand = sh.cell(row + 3, 6).value
                features = sh.cell(row + 3, 8).value
                lead_time = sh.cell(row + 3, 16 if sheet_name == 'Hardware' else 15).value
                
                if item_name and str(item_name).strip() not in ["Drawing Ref", "Product Code", "Insert Here", "Location", "Task"]:
                    item_str = str(item_name).strip()
                    price = float(unit_price) if isinstance(unit_price, (int, float)) and unit_price > 0 else 180.0
                    cost = float(actual_cost) if isinstance(actual_cost, (int, float)) and actual_cost > 0 else round(price * 2, 2)
                    
                    tasks.append({
                        "id": f"task-{cat_id}-{task_counter}",
                        "categoryId": cat_id,
                        "section": current_section,
                        "sectionPt": translate(current_section),
                        "taskName": {
                            "en": item_str,
                            "pt": translate(item_str)
                        },
                        "scope": {
                            "en": f"Supply & fit {item_str} for {current_section}",
                            "pt": f"Fornecimento e instalação de {translate(item_str)} para {translate(current_section)}"
                        },
                        "contractorName": "Precision Tradesmen Co.",
                        "estimatedBudget": round(cost * 1.12, 2),
                        "actualCost": round(cost, 2),
                        "quantity": 2,
                        "unitPrice": round(price, 2),
                        "status": "In Progress" if task_counter % 3 == 0 else ("Completed" if task_counter % 2 == 0 else "Not Started"),
                        "productCode": str(prod_code) if prod_code and "Insert" not in str(prod_code) else f"PRD-{task_counter:04d}",
                        "productBrand": str(prod_brand) if prod_brand and "Insert" not in str(prod_brand) else "Buster + Punch / Grohe",
                        "finish": str(finish_val) if finish_val and "Insert" not in str(finish_val) else "Brushed Brass",
                        "drawingRef": str(drawing_ref) if drawing_ref and "Insert" not in str(drawing_ref) else f"SPEC-{task_counter:03d}",
                        "leadTime": str(lead_time) if lead_time and "Insert" not in str(lead_time) else "3-4 weeks",
                        "externalUrls": ["https://www.busterandpunch.com", "https://www.architectural-hardware.co.uk"],
                        "attachments": [
                            {
                                "id": f"att-{task_counter}-1",
                                "name": f"Supplier_Quote_{item_str.replace(' ', '_')}.pdf",
                                "type": "quote",
                                "url": "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=400",
                                "size": "3.1 MB",
                                "uploadedAt": "2026-10-10T16:00:00Z"
                            },
                            {
                                "id": f"att-{task_counter}-2",
                                "name": f"Store_Receipt_{item_str.replace(' ', '_')}.pdf",
                                "type": "receipt",
                                "url": "https://images.unsplash.com/photo-1554224154-26032ffc0d07?w=400",
                                "size": "890 KB",
                                "uploadedAt": "2026-10-25T13:45:00Z"
                            }
                        ] if task_counter % 3 == 1 else [],
                        "itemStatus": "Ordered"
                    })
                    task_counter += 1
                row += 6

    # Sum up actuals and budgets per category so totals match accurately
    cat_budgets = {}
    cat_actuals = {}
    for t in tasks:
        cid = t["categoryId"]
        cat_budgets[cid] = cat_budgets.get(cid, 0.0) + t["estimatedBudget"]
        cat_actuals[cid] = cat_actuals.get(cid, 0.0) + t["actualCost"]

    for c in categories:
        cid = c["id"]
        if cid in cat_budgets and cat_budgets[cid] > 0:
            c["proposedBudget"] = round(cat_budgets[cid], 2)
            c["actualCost"] = round(cat_actuals[cid], 2)

    project_info = {
        "projectName": "The Renovation Hub - Villa Bellatrix",
        "projectAddress": "Avenida da Liberdade 142, Lisboa / 24 Chelsea Park Gardens, London",
        "clientName": "Dr. Helena & Marcus Vance",
        "clientAddress": "18 Quinta da Marinha, Cascais",
        "clientPhoneNumber": "+351 912 345 678 / +44 20 7946 0912",
        "currency": "EUR",
        "currencySymbol": "€"
    }

    output = {
        "project": project_info,
        "categories": categories,
        "tasks": tasks
    }

    os.makedirs('src/seed', exist_ok=True)
    with open('src/seed/renovationData.json', 'w', encoding='utf-8') as f:
        json.dump(output, f, indent=2, ensure_ascii=False)

    print(f"Parsed successfully! Categories: {len(categories)}, Total tasks: {len(tasks)}")

if __name__ == '__main__':
    run()
